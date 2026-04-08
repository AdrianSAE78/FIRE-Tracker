import streamlit as st

def Emergency_Fund_Thermometer(emergency_balance: float, months_covered: float, days_covered: int, target_months: int, emergency_goal: float, emergency_progress: float):
    st.title("Escudo de Emergencia")
    st.caption("Mide tu liquidez inmediata y blinda tu portafolio contra imprevistos antes de invertir en activos volátiles.")
    st.markdown("---")

    if months_covered < 3:
        status_color = "#EF4444"
        bg_color = "#450a0a"
        border_color = "#991b1b"
        icon = "🚨"
        alert_title = "Vulnerabilidad Alta (Menos de 3 meses)"
        alert_msg = "Matemáticamente, tu riesgo de arruinar el interés compuesto es alto. Se recomienda redirigir el 100% de tus aportes a Fiducia Cash antes de comprar más VOO."
    elif months_covered >= 6:
        status_color = "#10B981"
        bg_color = "#064e3b"
        border_color = "#065f46"
        icon = "✅"
        alert_title = "¡Blindaje Completo! (6+ meses)"
        alert_msg = "Tienes total paz mental frente a despidos o emergencias. Puedes destinar el 100% de tu excedente de capital a tu meta FIRE (VOO)."
    else:
        status_color = "#F59E0B"
        bg_color = "#451a03"
        border_color = "#92400e"
        icon = "⏳"
        alert_title = "Colchón en Construcción (3 a 6 meses)"
        alert_msg = "Tienes una base sólida, pero aún no estás completamente blindado. Mantén aportes mixtos (Fiducia + VOO) hasta llegar a la meta."

    st.markdown(
        f"""
        <div style="background: {bg_color}; border: 1px solid {border_color}; border-radius: 12px; padding: 1.2rem; margin-bottom: 2rem;">
            <div style="display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.4rem;">
                <span style="font-size: 1.5rem;">{icon}</span>
                <span style="font-size: 1.1rem; font-weight: 700; color: {status_color};">{alert_title}</span>
            </div>
            <div style="color: #D1D5DB; font-size: 0.95rem; margin-left: 2.2rem; line-height: 1.5;">{alert_msg}</div>
        </div>
        """, unsafe_allow_html=True
    )

    col_em1, col_em2, col_em3 = st.columns(3)

    with col_em1:
        st.metric(label="Liquidez Inmediata", value=f"${emergency_balance:,.0f}")
        st.caption("En Fiducia Cash")
    with col_em2:
        st.metric(label="Tiempo de Supervivencia", value=f"{months_covered:.1f} meses")
        st.caption(f"Aprox. **{days_covered}** días cubiertos")
    with col_em3:
        st.metric(label=f"Meta Ideal ({target_months} meses)", value=f"${emergency_goal:,.0f}")
        remaining = emergency_goal - emergency_balance
        if remaining > 0:
            st.caption(f"Faltan ${remaining:,.0f}")

    st.markdown("<div style='height: 1.5rem;'></div>", unsafe_allow_html=True)

    # Barra de progreso
    progress_pct = emergency_progress * 100
    st.markdown(
        f"""
        <div style="display:flex; justify-content:space-between; align-items:flex-end; margin-bottom:0.5rem;">
          <span style="font-size:0.95rem; color:#9ca3af; font-weight:500;">Nivel de Blindaje</span>
          <span style="font-size:1.2rem; color:{status_color}; font-weight:700; font-family:'Space Grotesk', sans-serif;">{progress_pct:.1f}%</span>
        </div>
        """,
        unsafe_allow_html=True,
    )
    st.progress(emergency_progress)