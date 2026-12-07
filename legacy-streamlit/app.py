import streamlit as st
from streamlit_option_menu import option_menu
from components.control_panel import Control_Panel
from components.configuration_panel import Configuration
from components.friction_optimizer import Friction_Optimizer
from components.emergency_fund import Emergency_Fund_Thermometer
from components.snowball_effect import Snowball_Effect
from logic.get_data import get_data

st.set_page_config(page_title="FIRE Tracker Pro", layout="wide")

def local_css(file_name):
    with open(file_name) as f:
        st.markdown(f"<style>{f.read()}</style>", unsafe_allow_html=True)

local_css("assets/style.css")

df_parameters = get_data("SELECT * FROM fire_parameters WHERE fire_parameters_id = 1")
df_equity = get_data("SELECT * FROM equity")

fire_goal = df_parameters['fire_number_goal'][0]
contribution = df_parameters['monthly_contribution'][0]
df_voo = df_equity[df_equity['asset'] == 'ETF VOO']

voo_market_price = 603.82

current_fire_balance = df_voo['shares_quantity'].sum() * voo_market_price
progress_percentage = (current_fire_balance / fire_goal) * 100
df_flow = get_data("SELECT * FROM flow_friction")

df_friction = get_data("SELECT * FROM flow_friction")

monthly_expenses = df_parameters['monthly_expenses'][0]
df_liquidity = df_equity[df_equity['asset'] == 'Fiducia Cash']
emergency_balance = df_liquidity['average_purchase_price'].sum()
target_months = 6 
emergency_goal = monthly_expenses * target_months
if monthly_expenses > 0:
    months_covered = emergency_balance / monthly_expenses
    days_covered = int(months_covered * 30)
    emergency_progress = min(emergency_balance / emergency_goal, 1.0) 
else:
    months_covered = 0
    days_covered = 0
    emergency_progress = 0.0

df_dividend = get_data("SELECT * FROM dividend")
df_voo_equity = get_data("SELECT * FROM equity WHERE asset = 'ETF VOO'")

with st.sidebar:
    selected = option_menu(
        menu_title=None,
        options=["Panel de Control", "Configuración", "Optimizador De Fricción", "Termómetro de Fondo de Emergencia", "Efecto Bola de Nieve (Dividendos)"],
        icons=["house", "gear", "speedometer", "thermometer", "snow"],
        menu_icon="cast",
        default_index=0,
        orientation="vertical",
        styles={
            "container": {"padding": "0!important", "background-color": "transparent!important"},
            "nav-link": {
                "font-size": "14px",
                "font-weight": "600",
                "text-align": "left",
                "margin": "6px 0",
                "border-radius": "12px",
                "padding": "10px 12px",
                "color": "#ffffff",
            },
            "nav-link-selected": {
                "background-color": "#0e7490",
                "color": "#ecfeff",
            },
        },
    )

if selected == "Panel de Control":
    Control_Panel(fire_goal, current_fire_balance, progress_percentage, contribution, df_flow)
elif selected == "Configuración":
    Configuration()
elif selected == "Optimizador De Fricción":
    Friction_Optimizer(df_friction, contribution)
elif selected == "Termómetro de Fondo de Emergencia":
    Emergency_Fund_Thermometer(emergency_balance, months_covered, days_covered, target_months, emergency_goal, emergency_progress)
elif selected == "Efecto Bola de Nieve (Dividendos)":
    Snowball_Effect(df_dividend, df_voo_equity)