import streamlit as st
import pandas as pd

def Snowball_Effect(df_dividend, df_voo_equity):
    st.title("Efecto Bola de Nieve (Dividendos)")
    st.caption("El poder del interés compuesto en acción. Monitorea tus ingresos pasivos y la acumulación de tu capital.")
    st.markdown("---")

    if not df_dividend.empty and not df_voo_equity.empty:
        total_dividend = df_dividend['amount_received'].sum()
        voo_titles = df_voo_equity['shares_quantity'].sum()
        average_price = df_voo_equity['average_purchase_price'].mean()
        
        total_base_cost = voo_titles * average_price
        yield_on_cost = (total_dividend / total_base_cost) * 100 if total_base_cost > 0 else 0.0

        free_shares_generated = total_dividend / average_price if average_price > 0 else 0

        col_div1, col_div2, col_div3, col_div4 = st.columns(4)
        
        with col_div1:
            st.metric(label="Ingresos Pasivos", value=f"${total_dividend:,.2f}")
            st.caption("100% Reinvertidos (DRIP)")
        with col_div2:
            st.metric(label="Acciones Gratuitas", value=f"{free_shares_generated:.3f}")
            st.caption("Generadas vía dividendos")
        with col_div3:
            st.metric(label="Yield on Cost (YOC)", value=f"{yield_on_cost:.2f}%")
            st.caption("Rendimiento sobre tu costo")
        with col_div4:
            st.metric(label="Costo Base VOO", value=f"${total_base_cost:,.0f}") 
            st.caption("Capital inyectado")

        st.markdown("<div style='height: 1.5rem;'></div>", unsafe_allow_html=True)

        df_dividend['date'] = pd.to_datetime(df_dividend['date'])
        df_dividend = df_dividend.sort_values('date')
        df_dividend['Month_Year'] = df_dividend['date'].dt.to_period('M').astype(str)

        monthly_div = df_dividend.groupby('Month_Year')['amount_received'].sum().reset_index()
        monthly_div['Cumulative'] = monthly_div['amount_received'].cumsum()

        col_chart1, col_chart2 = st.columns(2)
        
        with col_chart1:
            st.markdown("<p style='font-size: 1rem; font-weight: 600; color: #E5E7EB; margin-bottom:0;'>Flujo de Caja (Mensual)</p>", unsafe_allow_html=True)
            st.caption("Pagos discretos recibidos por mes")
            st.bar_chart(monthly_div.set_index('Month_Year')['amount_received'], color="#38BDF8")
            
        with col_chart2:
            st.markdown("<p style='font-size: 1rem; font-weight: 600; color: #10B981; margin-bottom:0;'>La Bola de Nieve (Acumulado)</p>", unsafe_allow_html=True)
            st.caption("Crecimiento exponencial de tu portafolio")
            st.area_chart(monthly_div.set_index('Month_Year')['Cumulative'], color="#10B981")

    else:
        st.info("Aún no has registrado dividendos. Cuando recibas tu primer pago y lo registres, aquí verás crecer tu bola de nieve.")