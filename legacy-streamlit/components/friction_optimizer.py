import streamlit as st

def Friction_Optimizer(df_friction, contribution: float):
    st.title("Optimizador de Fricción")
    st.caption("Analiza las comisiones de tus transferencias y descubre la ruta más eficiente para fondeos.")
    st.markdown("---")

    if not df_friction.empty:
        network_resume = df_friction.groupby('network_used').agg(
            Average_Friction_Percentage=('friction_percentage', 'mean'),
            Total_Cost_USD=('friction_cost_usd', 'sum'),
            Total_Transactions=('flow_friction_id', 'count')
        ).reset_index()
        
        cheapest_network = network_resume.loc[network_resume['Average_Friction_Percentage'].idxmin()]
        most_expensive = network_resume.loc[network_resume['Average_Friction_Percentage'].idxmax()]

        min_friction_rate = cheapest_network['Average_Friction_Percentage']
        max_friction_rate = most_expensive['Average_Friction_Percentage']

        projected_fee = contribution * (min_friction_rate / 100)
        potential_savings = contribution * ((max_friction_rate - min_friction_rate) / 100)

        st.subheader("Plan de Ejecución Sugerido")

        col_rec1, col_rec2 = st.columns(2)
        with col_rec1:
            st.markdown(
                f"""
                <div style="background: #172554; border: 1px solid #1E3A8A; border-radius: 12px; padding: 1.2rem; height: 100%;">
                    <div style="font-size:0.85rem; text-transform:uppercase; color:#93C5FD; font-weight:700; margin-bottom: 0.5rem;">Mejor Red para enviar ${contribution:,.0f}</div>
                    <div style="font-size:2.2rem; font-family:'Space Grotesk', sans-serif; font-weight:700; color:#67E8F9; line-height:1.2;">{cheapest_network['network_used']}</div>
                    <div style="font-size:0.9rem; color:#9ca3af; margin-top: 0.5rem;">Costo proyectado: <span style="color:#FCA5A5; font-weight:bold;">${projected_fee:,.2f}</span> ({min_friction_rate:.2f}%)</div>
                </div>
                """, unsafe_allow_html=True
            )
        with col_rec2:
            if potential_savings > 0:
                st.metric(
                    label="Dinero salvado vs Peor Ruta", 
                    value=f"${potential_savings:,.2f}", 
                    delta=f"Evitas usar {most_expensive['network_used']} ({max_friction_rate:.2f}%)"
                )
            else:
                st.metric(label="Ruta Única Optimizada", value=f"${projected_fee:,.2f}", delta="Comisión más baja")

        st.markdown("<div style='height: 1.5rem;'></div>", unsafe_allow_html=True)

        col_viz1, col_viz2 = st.columns([1.2, 1])
        
        with col_viz1:
            st.write("**Desglose Histórico por Red**")
            st.dataframe(
                network_resume,
                column_config={
                    "network_used": "Red Utilizada",
                    "Average_Friction_Percentage": st.column_config.NumberColumn("Fricción Media", format="%.2f%%"),
                    "Total_Cost_USD": st.column_config.NumberColumn("Costo Histórico", format="$%.2f"),
                    "Total_Transactions": st.column_config.NumberColumn("Txns")
                },
                hide_index=True,
                width='stretch'
            )
            
        with col_viz2:
            st.write("**Comparativa de Fricción (%)**")
            chart_data = network_resume.set_index('network_used')['Average_Friction_Percentage']
            st.bar_chart(chart_data, color="#EF4444")

    else:
        st.info("Aún no tienes registros de transferencias en tu base de datos para analizar la fricción.")

    