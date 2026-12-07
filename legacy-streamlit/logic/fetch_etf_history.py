import streamlit as st
import sqlite3
import pandas as pd

@st.cache_data(ttl=3600) # Expira en 1 hora
def fetch_etf_history():
    try:
        etf_conn = sqlite3.connect("etf_data.db")
        etf_query = "SELECT * FROM etf_history WHERE ticker = 'VOO' ORDER BY date ASC"
        record = pd.read_sql_query(etf_query, etf_conn)
        etf_conn.close()
        return record
    except Exception as e:
        return pd.DataFrame()