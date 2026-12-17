const ExtensionUtils = imports.misc.extensionUtils
const Me = ExtensionUtils.getCurrentExtension()

const { fetch } = Me.imports.helpers.fetch
const { createQuoteSummaryFromYahooData } = Me.imports.services.dto.quoteSummary
const { createQuoteHistoricalFromYahooData } = Me.imports.services.dto.quoteHistorical
const { createNewsListFromYahooData } = Me.imports.services.dto.newsList

const TW_YAHOO_CHART_ENDPOINT = 'https://tw.stock.yahoo.com/_td-stock/api/resource/FinanceChartService.ApacLibraCharts'
const RSS_NEWS_ENDPOINT = 'https://feeds.finance.yahoo.com/rss/2.0/headline?s={SYMBOL}&region=US&lang=en-US'

const CURRENCY_SYMBOLS = {
  USD: '$',
  TWD: 'NT$',
  EUR: '€',
  GBP: '£',
  JPY: '¥',
  HKD: 'HK$',
  CNY: '¥'
}

const toNumberOrNull = value => {
  if (value === null || value === undefined || value === '' || value === '-') {
    return null
  }
  const num = Number(value)
  return Number.isNaN(num) ? null : num
}

const buildTwYahooChartUrl = (symbol, type = 'tick') => {
  const encodedSymbols = encodeURIComponent(JSON.stringify([symbol]))
  return `${TW_YAHOO_CHART_ENDPOINT};symbols=${encodedSymbols};type=${type}`
}

var getQuoteSummary = async ({ symbol }) => {
  const url = buildTwYahooChartUrl(symbol, 'tick')
  const response = await fetch({ url })

  if (!response.ok) {
    return createQuoteSummaryFromYahooData({
      symbol,
      quoteData: null,
      error: `${response.statusText} - ${response.text()}`
    })
  }

  const rawData = response.json()
  const chart = Array.isArray(rawData) && rawData[0] ? rawData[0].chart : null

  if (!chart || !chart.meta) {
    return createQuoteSummaryFromYahooData({
      symbol,
      quoteData: null,
      error: 'Invalid response data'
    })
  }

  const meta = chart.meta || {}
  const quote = chart.quote || {}

  const price = toNumberOrNull(quote.price) ?? toNumberOrNull(meta.regularMarketPrice)
  const prevClose = toNumberOrNull(quote.previousClose) ?? toNumberOrNull(meta.previousClose) ?? toNumberOrNull(meta.chartPreviousClose)

  let change = toNumberOrNull(quote.change)
  if (change === null && price !== null && prevClose !== null) {
    change = price - prevClose
  }

  let changePercent = toNumberOrNull(quote.changePercent)
  if (changePercent !== null) {
    changePercent = changePercent / 100
  } else if (change !== null && prevClose) {
    changePercent = change / prevClose
  }

  const quoteData = {
    quoteSummary: {
      result: [
        {
          price: {
            longName: meta.name || symbol,
            regularMarketTime: meta.regularMarketTime || null,
            regularMarketPrice: price,
            regularMarketPreviousClose: prevClose,
            regularMarketChange: change,
            regularMarketChangePercent: changePercent,
            regularMarketOpen: toNumberOrNull(quote.openPrice),
            regularMarketDayHigh: toNumberOrNull(quote.dayHighPrice),
            regularMarketDayLow: toNumberOrNull(quote.dayLowPrice),
            regularMarketVolume: toNumberOrNull(quote.volume),
            currencySymbol: CURRENCY_SYMBOLS[meta.currency] || meta.currency || '$',
            exchangeName: meta.exchangeName || '',
            marketState: 'REGULAR'
          }
        }
      ]
    }
  }

  return createQuoteSummaryFromYahooData({ symbol, quoteData })
}

var getHistoricalQuotes = async ({ symbol, range = '1mo', includeTimestamps = true }) => {
  const url = buildTwYahooChartUrl(symbol, 'tick')
  const response = await fetch({ url })

  if (response.ok) {
    const rawData = response.json()
    const chart = Array.isArray(rawData) && rawData[0] ? rawData[0].chart : null
    if (chart) {
      return createQuoteHistoricalFromYahooData({ chart: { result: [chart] } })
    }
    return createQuoteHistoricalFromYahooData(null, 'Invalid historical data')
  } else {
    return createQuoteHistoricalFromYahooData(null, `${response.statusText} - ${response.text()}`)
  }
}

var getNewsList = async ({ symbol }) => {
  const url = RSS_NEWS_ENDPOINT.replace('{SYMBOL}', encodeURIComponent(symbol))
  const response = await fetch({ url })

  if (response.ok) {
    return createNewsListFromYahooData(response.text())
  } else {
    return createNewsListFromYahooData(null, `${response.statusText} - ${response.text()}`)
  }
}
