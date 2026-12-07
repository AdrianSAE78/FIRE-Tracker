import sqlite3

def inject_initial_data():
    print("Connecting to inject your real data...")
    conexion = sqlite3.connect("my_portfolio.db")
    cursor = conexion.cursor()

    cursor.execute('''
    INSERT OR REPLACE INTO fire_parameters (fire_parameters_id, net_income, monthly_expenses, monthly_expenses_future, fire_number_goal, monthly_contribution)
    VALUES (1, 600.00, 220.00, 4000.00, 1200000.00, 150.00)
    ''')

    initial_equity = [
        ('Largo Plazo (FIRE)', 'ETF VOO', 'Hapi', 0.87486, 182.36),
        ('Liquidez y Corto Plazo', 'Fiducia Cash', 'Fondo de emergencia', 0.0, 667.43)
    ]
    cursor.executemany('''
    INSERT INTO equity (category, asset, platform, shares_quantity, average_purchase_price)
    VALUES (?, ?, ?, ?, ?)
    ''', initial_equity)

    initial_flows = [
        ('2026-01-27', 10.00, 9.74, 0.15, 0.41, 4.10, 'AVAX'),
        ('2026-02-13', 150.00, 146.72, 0.15, 3.43, 2.29, 'SOL'),
        ('2026-03-05', 400.00, 390.63, 0.15, 9.52, 2.38, 'SOL'),
    ]
    cursor.executemany('''
    INSERT INTO flow_friction (date, starting_capital, amount_received, broker_commission, friction_cost_usd, friction_percentage, network_used)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ''', initial_flows)

    conexion.commit()
    conexion.close()
    print("Data injection completed successfully. Your real data has been stored in the database.")

if __name__ == "__main__":
    inject_initial_data()