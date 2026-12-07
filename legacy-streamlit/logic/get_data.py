import sqlite3
import pandas as pd
import streamlit as st

@st.cache_data
def get_data(query):
    conexion = sqlite3.connect("my_portfolio.db")
    df = pd.read_sql_query(query, conexion)
    conexion.close()
    return df