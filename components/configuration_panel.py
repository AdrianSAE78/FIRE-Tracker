import streamlit as st
from streamlit_option_menu import option_menu

def Configuration():
    st.title("Configuración de Parámetros FIRE")
    st.caption("Ajusta tus metas, contribuciones y gastos para personalizar tu camino hacia la independencia financiera.")

    selected = option_menu(
        menu_title=None,
        options=["Parámetros FIRE", "Patrimonio y Asignación de Activos", "Flujo y Fricción", "Efecto Bola de Nieve (Dividendos)"],
        icons=["gear", "cash", "fan", "snow"],
        menu_icon="cast",
        default_index=0,
        orientation="horizontal",
        styles={
            "container": {"padding": "0!important", "background-color": "transparent!important"},
            "nav-link": {
                "font-size": "14px",
                "font-weight": "600",
                "text-align": "center",
                "margin": "0 4px",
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

    if selected == "Parámetros FIRE":
        st.text_input("Ingreso Neto Actual ($)", value="500")
        st.text_input("Gastos Mensuales ($)", value="4000", help="Incluye todos tus gastos mensuales, como vivienda, alimentación, transporte, entretenimiento, etc.")
        st.text_input("Gastos Mensuales Objetivo ($)", value="3000", help="¿Cuál es tu objetivo de gastos mensuales en el momento de alcanzar la independencia financiera? Esto puede ser diferente a tus gastos actuales, ya que podrías reducir ciertos gastos o eliminar otros al alcanzar la independencia financiera.")
        st.text_input("Aporte Mensual ($)", value="200", help="¿Cuál es tu aporte mensual a tu inversión?")
        st.button("Guardar Parámetros", help="Haz clic para guardar tus parámetros de independencia financiera. Esto te ayudará a personalizar tu camino hacia la independencia financiera y a realizar un seguimiento de tu progreso.")


    elif selected == "Patrimonio y Asignación de Activos":
        st.text_input("Categoría de Inversión", value="Largo Plazo (FIRE)", help="¿En qué categoría de inversión estás aportando? Esto puede ser importante para calcular tu progreso hacia la independencia financiera, ya que diferentes categorías de inversión pueden tener diferentes tasas de retorno y riesgos asociados.")
        st.text_input("Activo", value="VOO", help="¿En qué activo estás invirtiendo para alcanzar tu meta de independencia financiera? Esto puede ser importante para calcular tu progreso, ya que diferentes activos pueden tener diferentes tasas de retorno y riesgos asociados.")
        st.text_input("Plataforma / Propósito", value="Hapi", help="¿En qué broker estás invirtiendo? Esto puede ser importante para calcular tu progreso, ya que diferentes brokers pueden tener diferentes comisiones y características que pueden afectar tu inversión.")
        st.button("Guardar Asignación de Activos", help="Haz clic para guardar tu asignación de activos. Esto te ayudará a personalizar tu camino hacia la independencia financiera y a realizar un seguimiento de tu progreso.")


    elif selected == "Flujo y Fricción":
        st.date_input("Fecha de Transacción", help="Selecciona la fecha para registrar tu progreso.")
        st.number_input("Capital de Salida ($)", value=210, help="¿Cuál es el capital que esta egresando de tu cuenta bancaria?")
        st.number_input("Monto USDT/USDC", value=200, help="¿Cuál es el monto neto que obtuviste al comprar USDT o USDC?")
        st.number_input("Monto Recibido ($)", value=190, help="¿Cuál es el monto que recibiste en tu cuenta de Hapi (O cualquier otro broker)?")
        st.number_input("Comisión ($)", value=0.15, help="¿Cuál es la comisión total que pagaste por la compra del ETF?")
        st.number_input("Cantidad de Acciones Compradas", value=0.33, help="¿Cuántas acciones del ETF compraste con tu aporte mensual?")
        st.text_input("Red Cripo Utilizada", value="Binance", help="¿Qué red de criptomonedas utilizaste para transferir tus fondos?")
        st.text_input("UID", value="123456789", help="¿Cuál es el UID de tu cuenta de Binance? Puedes encontrarlo en la sección de perfil de tu cuenta.")
        st.text_input("Wallet Destino", value="1234", help="Pon los últimos 4 dígitos de tu wallet de destino.")
        st.text_input("TXID / Hash de Transacción", value="", help="¿Tienes el TXID o hash de la transacción? Esto es útil para verificar la transferencia en la blockchain.")
        st.button("Guardar Flujo y Fricción", help="Haz clic para guardar tu flujo de inversión y fricción. Esto te ayudará a personalizar tu camino hacia la independencia financiera y a realizar un seguimiento de tu progreso.")


    elif selected == "Efecto Bola de Nieve (Dividendos)":
        st.subheader("Dividendos (Efecto Bola de Nieve)")
        st.date_input("Fecha de Dividendo", help="Selecciona la fecha en que recibiste el dividendo.")
        st.number_input("Monto del Dividendo ($)", value=0, help="¿Cuál es el monto del dividendo que recibiste?")
        st.number_input("Cantidad de Acciones Compradas con el Dividendo", value=0, help="¿Cuántas acciones adicionales del ETF pudiste comprar con el dividendo recibido? Esto es importante para calcular el efecto bola de nieve en tu camino hacia la independencia financiera.")
        st.button("Guardar Dividendo", help="Haz clic para guardar tu información de dividendos. Esto te ayudará a personalizar tu camino hacia la independencia financiera y a realizar un seguimiento de tu progreso.")