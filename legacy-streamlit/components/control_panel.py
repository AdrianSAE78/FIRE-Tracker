import streamlit as st
import sqlite3
import datetime
import pandas as pd
from logic.fetch_etf_history import fetch_etf_history

def Control_Panel(fire_goal: float, current_fire_balance: float, progress_percentage: float, contribution: float, df_flow: pd.DataFrame):

    remaining_distance = fire_goal - current_fire_balance

    st.title("Panel de Control FIRE")
    st.caption("Monitorea tu patrimonio, detecta oportunidades estratégicas y ejecuta tu plan.")
    st.markdown("---")

    # KPIs Principales
    st.subheader("Visión General")
    col1, col2, col3 = st.columns(3)
    with col1:
        st.metric(label="Meta FIRE", value=f"${fire_goal:,.0f}")
    with col2:
        st.metric(label="Saldo Actual (FIRE)", value=f"${current_fire_balance:,.0f}")
    with col3:
        st.metric(label="Aporte Mensual", value=f"${contribution:,.0f}")

    st.markdown("<div style='height: 1rem;'></div>", unsafe_allow_html=True)

    # Barra de progreso y próximos pasos
    progress_color = "#10B981" if progress_percentage >= 70 else "#38BDF8"
    st.markdown(
        f"""
        <div style="display:flex; justify-content:space-between; align-items:flex-end; margin-bottom:0.5rem;">
          <span style="font-size:1rem; color:#9ca3af; font-weight:500;">Avance del plan</span>
          <span style="font-size:1.2rem; color:{progress_color}; font-weight:700; font-family:'Space Grotesk', sans-serif;">{progress_percentage:.2f}%</span>
        </div>
        """,
        unsafe_allow_html=True,
    )
    st.progress(progress_percentage / 100)
    st.caption(f"Faltan **${remaining_distance:,.2f}** para alcanzar la independencia financiera.")
    st.markdown("---")

    # ORÁCULO DE INVERSIÓN (VOO) ---
    st.subheader("Oráculo de Inversión (VOO)")

    df_flow['date'] = pd.to_datetime(df_flow['date'])
    today = datetime.date.today()
    current_month = today.month
    current_year = today.year

    # Aportes del mes actual
    month_contribution = df_flow[(df_flow['date'].dt.month == current_month) & (df_flow['date'].dt.year == current_year)]

    if not month_contribution.empty:
        target_month = current_month + 1 if current_month < 12 else 1
        st.success(f"Aporte detectado. Preparando ventana de compra para el mes {target_month}.")
    else:
        target_month = current_month
        st.info(f"Sin aportes en el mes {today.month}. Analizando ventana óptima de entrada.")

    # Algoritmo de Probabilidad
    record = fetch_etf_history()

    if not record.empty:
        record['date'] = pd.to_datetime(record['date'])
        record['Variation_%'] = record['close_price'].pct_change() * 100
        record['Day'] = record['date'].dt.day
        buy_days = record[(record['Day'] >= 1) & (record['Day'] <= 15)].copy()

        days_analysis = buy_days.groupby('Day').agg(
            Average_Variation = ('Variation_%', 'mean'),
            Times_Down = ('Variation_%', lambda x: (x < 0).sum()),
            Total_Observations = ('Variation_%', 'count')
        ).reset_index()

        days_analysis['Probability_Down_%'] = (days_analysis['Times_Down'] / days_analysis['Total_Observations']) * 100
        best_day = days_analysis.loc[days_analysis['Probability_Down_%'].idxmax()]

        col_info, col_chart = st.columns([1, 1.5])

        with col_info:
            st.markdown(
                f"""
                <div style="background: #172554; border: 1px solid #1E3A8A; border-radius: 12px; padding: 1.2rem; margin-bottom: 1rem;">
                  <div style="font-size:0.8rem; text-transform:uppercase; letter-spacing:0.05em; color:#93C5FD; font-weight:700; margin-bottom: 0.5rem;">Fecha Sugerida de Compra</div>
                  <div style="font-size:2rem; font-family:'Space Grotesk', sans-serif; font-weight:700; color:#67E8F9; line-height:1;">Día {int(best_day['Day'])}</div>
                </div>
                """,
                unsafe_allow_html=True,
            )
            st.metric(label="Probabilidad de caída (Histórica)", value=f"{best_day['Probability_Down_%']:.1f}%")
            st.metric(label="Rendimiento promedio ese día", value=f"{best_day['Average_Variation']:.3f}%")
            st.caption("Basado en el histórico del ETF VOO.")
            
        with col_chart:
            st.markdown("<p style='font-size: 0.9rem; margin-bottom:0;'>Probabilidad de caída por día (1-15)</p>", unsafe_allow_html=True)
            st.bar_chart(data=days_analysis, x='Day', y='Probability_Down_%', color="#38BDF8", x_label="Día del mes", y_label="Probabilidad de caída (%)")
    else:
        st.warning("No se pudo cargar el histórico de datos del ETF.")