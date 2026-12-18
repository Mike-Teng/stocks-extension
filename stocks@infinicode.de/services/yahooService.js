const ExtensionUtils = imports.misc.extensionUtils
const Me = ExtensionUtils.getCurrentExtension()

const { fetch } = Me.imports.helpers.fetch
const { createQuoteSummaryFromYahooData } = Me.imports.services.dto.quoteSummary
const { createQuoteHistoricalFromYahooData } = Me.imports.services.dto.quoteHistorical
const { createNewsListFromYahooData } = Me.imports.services.dto.newsList

const TW_YAHOO_CHART_ENDPOINT = 'https://tw.stock.yahoo.com/_td-stock/api/resource/FinanceChartService.ApacLibraCharts'
const YAHOO_QUOTE_PAGE_ENDPOINT = 'https://finance.yahoo.com/quote'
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

const rawNumberOrNull = field => {
  if (field && typeof field === 'object' && 'raw' in field) {
    return toNumberOrNull(field.raw)
  }
  return toNumberOrNull(field)
}

const percentToDecimal = value => (value !== null ? value / 100 : null)

const isTwOrIndexSymbol = symbol => {
  const upper = (symbol || '').toUpperCase()
  return upper.endsWith('.TW') || upper.endsWith('.TWO') || upper.startsWith('^')
}

const buildTwYahooChartUrl = (symbol, type = 'tick') => {
  const encodedSymbols = encodeURIComponent(JSON.stringify([symbol]))
  return `${TW_YAHOO_CHART_ENDPOINT};symbols=${encodedSymbols};type=${type}`
}

const extractYahooPageQuoteItem = (html, symbol) => {
  if (!html) {
    return null
  }

  const targetSymbol = symbol.toUpperCase()
  const scriptRegex = /<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g
  let best = null
  let match

  while ((match = scriptRegex.exec(html)) !== null) {
    const content = match[1]
    if (!content || (!content.includes('overnightMarketPrice') && !content.includes('regularMarketPrice'))) {
      continue
    }

    try {
      const outer = JSON.parse(content)
      if (!outer || typeof outer.body !== 'string') {
        continue
      }

      const body = JSON.parse(outer.body)
      const results = body?.quoteResponse?.result
      if (!Array.isArray(results)) {
        continue
      }

      for (const item of results) {
        if (item && typeof item === 'object' && (item.symbol || '').toUpperCase() === targetSymbol) {
          if (!best || ('overnightMarketPrice' in item && !('overnightMarketPrice' in best))) {
            best = item
          }
        }
      }
    } catch (e) {
      // ignore non-quote script blocks
    }
  }

  return best
}

const getUsYahooQuoteSummary = async symbol => {
  const url = `${YAHOO_QUOTE_PAGE_ENDPOINT}/${encodeURIComponent(symbol)}/`
  const response = await fetch({ url })

  if (!response.ok) {
    return null
  }

  const item = extractYahooPageQuoteItem(response.text(), symbol)
  if (!item) {
    return null
  }

  const regularPrice = rawNumberOrNull(item.regularMarketPrice)
  const prevClose = rawNumberOrNull(item.regularMarketPreviousClose)
  let regularChange = rawNumberOrNull(item.regularMarketChange)
  if (regularChange === null && regularPrice !== null && prevClose !== null) {
    regularChange = regularPrice - prevClose
  }

  let regularChangePercent = percentToDecimal(rawNumberOrNull(item.regularMarketChangePercent))
  if (regularChangePercent === null && regularChange !== null && prevClose) {
    regularChangePercent = regularChange / prevClose
  }

  const preMarketPrice = rawNumberOrNull(item.preMarketPrice)
  const postMarketPrice = rawNumberOrNull(item.postMarketPrice)
  const overnightMarketPrice = rawNumberOrNull(item.overnightMarketPrice)

  let marketState = item.marketState || 'REGULAR'
  if (marketState === 'PREPRE' && preMarketPrice !== null) {
    marketState = 'PRE'
  } else if (marketState === 'POSTPOST' && postMarketPrice !== null) {
    marketState = 'POST'
  }

  const quoteData = {
    quoteSummary: {
      result: [
        {
          price: {
            longName: item.longName || item.shortName || symbol,
            regularMarketTime: rawNumberOrNull(item.regularMarketTime),
            regularMarketPrice: regularPrice,
            regularMarketPreviousClose: prevClose,
            regularMarketChange: regularChange,
            regularMarketChangePercent: regularChangePercent,
            regularMarketOpen: rawNumberOrNull(item.regularMarketOpen),
            regularMarketDayHigh: rawNumberOrNull(item.regularMarketDayHigh),
            regularMarketDayLow: rawNumberOrNull(item.regularMarketDayLow),
            regularMarketVolume: rawNumberOrNull(item.regularMarketVolume),
            currencySymbol: CURRENCY_SYMBOLS[item.currency] || item.currency || '$',
            exchangeName: item.fullExchangeName || item.exchangeName || '',
            marketState,
            preMarketPrice,
            preMarketChange: rawNumberOrNull(item.preMarketChange),
            preMarketChangePercent: percentToDecimal(rawNumberOrNull(item.preMarketChangePercent)),
            preMarketTime: rawNumberOrNull(item.preMarketTime),
            postMarketPrice,
            postMarketChange: rawNumberOrNull(item.postMarketChange),
            postMarketChangePercent: percentToDecimal(rawNumberOrNull(item.postMarketChangePercent)),
            postMarketTime: rawNumberOrNull(item.postMarketTime),
            overnightMarketPrice,
            overnightMarketChange: rawNumberOrNull(item.overnightMarketChange),
            overnightMarketChangePercent: percentToDecimal(rawNumberOrNull(item.overnightMarketChangePercent)),
            overnightMarketTime: rawNumberOrNull(item.overnightMarketTime)
          }
        }
      ]
    }
  }

  return createQuoteSummaryFromYahooData({ symbol, quoteData })
}

const getTwYahooQuoteSummary = async symbol => {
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

var getQuoteSummary = async ({ symbol }) => {
  if (!isTwOrIndexSymbol(symbol)) {
    try {
      const usSummary = await getUsYahooQuoteSummary(symbol)
      if (usSummary && !usSummary.Error) {
        return usSummary
      }
    } catch (e) {
      log(`stocks-extension: finance.yahoo.com quote fetch failed for ${symbol}, falling back to tw.stock.yahoo.com: ${e}`)
    }
  }

  return getTwYahooQuoteSummary(symbol)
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
