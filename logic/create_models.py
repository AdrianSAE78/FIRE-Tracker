import sqlite3

def initialize_database(bd_name="my_portfolio.db"):
    print("Connecting to the database and creating models...")
    conexion = sqlite3.connect(bd_name)
    cursor = conexion.cursor()

    # Modelo de Parámetros FIRE
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS fire_parameters (
        fire_parameters_id INTEGER PRIMARY KEY CHECK (fire_parameters_id = 1),
        net_income REAL,
        monthly_expenses REAL,
        monthly_expenses_future REAL,
        fire_number_goal REAL,
        monthly_contribution REAL
    )
    ''')

    # Modelo de Flujo y Fricción
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS flow_friction (
        flow_friction_id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT,
        starting_capital REAL,
        amount_received REAL,
        broker_commission REAL,
        shares_quantity REAL,
        friction_cost_usd REAL,
        friction_percentage REAL,
        network_used TEXT
    )
    ''')

    # Modelo de Patrimonio y Activos
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS equity (
        equity_id INTEGER PRIMARY KEY AUTOINCREMENT,
        category TEXT,
        asset TEXT,
        platform TEXT,
        shares_quantity REAL,
        average_purchase_price REAL
    )
    ''')

    # 4. Modelo de Dividendos
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS dividend (
        dividend_id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT,
        amount_received REAL,
        shares_purchased REAL
    )
    ''')

    conexion.commit()
    conexion.close()
    print("Models created successfully in the database.")

# Ejecutamos la función
if __name__ == "__main__":
    initialize_database()