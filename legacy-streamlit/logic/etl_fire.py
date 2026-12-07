import yfinance as yf
import pandas as pd
import sqlite3

def extract_data_etf(ticker_symbol, period):
    print(f"Initializing extraction of data for the ticker {ticker_symbol}")

    etf = yf.Ticker(ticker_symbol)

    raw_data = etf.history(period=period)

    if raw_data.empty:
        print(f"No data found for the ticker {ticker_symbol} with the specified period.")
        return None

    print("Data extraction completed successfully.")
    return raw_data

def transform_data_etf(raw_df, ticker_symbol):
    print("Initializing transformation of data")

    df = raw_df.copy()
    df = df.reset_index()

    df["Date"] = df["Date"].dt.tz_localize(None)

    df = df[['Date', 'Open', 'Close']]
    df = df.rename(columns = {
        'Date': 'date',
        'Open': 'open_price',
        'Close': 'close_price'
    })

    df['open_price'] = df['open_price'].round(2)
    df['close_price'] = df['close_price'].round(2)

    df['ticker'] = ticker_symbol

    df = df[['date', 'ticker', 'open_price', 'close_price']]

    print("Data transformation completed successfully.")
    return df

def load_data_etf(clean_df, db_name="etf_data.db"):
    print("Initializing loading of data into the database")

    conn = sqlite3.connect(db_name)
    cursor = conn.cursor()

    cursor.execute('''
        CREATE TABLE IF NOT EXISTS etf_history (
            date TEXT,
            ticker TEXT,
            open_price REAL,
            close_price REAL,
            PRIMARY KEY (date, ticker)
        )
    ''')

    clean_df['fecha'] = clean_df['date'].astype(str)

    clean_df.to_sql('temp_table', conn, if_exists='replace', index=False)

    cursor.execute('''
        INSERT OR REPLACE INTO etf_history (date, ticker, open_price, close_price)
        SELECT date, ticker, open_price, close_price FROM temp_table
    ''')

    cursor.execute('DROP TABLE temp_table')

    conn.commit()
    conn.close()
    print(f"Data loading completed successfully. Data has been stored in the database '{db_name}'.")

my_ticker = "VOO"
my_period = "10y"

my_raw_data = extract_data_etf(my_ticker, my_period)

if my_raw_data is not None:
    my_clean_data = transform_data_etf(my_raw_data, my_ticker)
    
    load_data_etf(my_clean_data)