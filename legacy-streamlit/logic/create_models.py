import sqlite3

def initialize_database(bd_name="my_portfolio.db"):
    print("Connecting to the database and creating models...")
    conn = sqlite3.connect(bd_name)
    cursor = conn.cursor()
    cursor.execute("PRAGMA foreign_keys = ON;")

    # Catálogos
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS catalog (
        catalog_id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT UNIQUE NOT NULL,
        value REAL,
        description TEXT,
        parent_id INTEGER REFERENCES catalog(catalog_id) ON DELETE CASCADE
    )
    ''')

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
        amount_cripto_received REAL,
        amount_broker_received REAL,
        broker_commission REAL,
        shares_quantity REAL,
        friction_cost_usd REAL,
        friction_percentage REAL,
        uid text,
        wallet_destination TEXT,
        transaction_hash TEXT,
        network_id INTEGER REFERENCES catalog(catalog_id),
        asset_id INTEGER REFERENCES catalog(catalog_id)
    )
    ''')

    # Modelo de Patrimonio y Activos
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS equity (
        equity_id INTEGER PRIMARY KEY AUTOINCREMENT,
        category_id INTEGER REFERENCES catalog(catalog_id),
        asset_id INTEGER REFERENCES catalog(catalog_id),
        platform_id INTEGER REFERENCES catalog(catalog_id),
        shares_quantity REAL,
        average_purchase_price REAL
    )
    ''')

    # 4. Modelo de Dividendos
    cursor.execute('''
    CREATE TABLE IF NOT EXISTS dividend (
        dividend_id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT,
        asset_id INTEGER REFERENCES catalog(catalog_id),
        amount_received REAL,
        shares_purchased REAL
    )
    ''')

    parent_catalogs = [
        ('cat_strategy', 1, 'Estrategia de Inversión (FIRE/Backup)', None),
        ('cat_institutions', 2, 'Plataformas e Instituciones', None),
        ('cat_networks', 3, 'Redes y Canales de Transferencia', None),
        ('cat_currencies', 4, 'Divisas', None),
        ('cat_asset_class', 5, 'Clase de Activo', None),
        ('cat_liquidity_tier', 6, 'Disponibilidad de Fondos', None),
    ]

    cursor.executemany('INSERT OR IGNORE INTO catalog (code, value, description, parent_id) VALUES (?, ?, ?, ?)', parent_catalogs)

    cursor.execute("SELECT code, catalog_id FROM catalog WHERE parent_id IS NULL")
    roots = dict(cursor.fetchall())

    sub_strategies = [
        ('strat_long_term', 10, 'Inversiones Largo Plazo', roots['cat_strategy']),
        ('strat_liquidity', 20, 'Liquidez Corto Plazo', roots['cat_strategy']),
        ('strat_alternative', 30, 'Alternativos', roots['cat_strategy']),
        ('strat_backup', 40, 'Respaldo Base', roots['cat_strategy'])
    ]

    cursor.executemany('INSERT OR IGNORE INTO catalog (code, value, description, parent_id) VALUES (?, ?, ?, ?)', sub_strategies)

    cursor.execute("SELECT code, catalog_id FROM catalog WHERE code LIKE 'strat_%'")
    strats = dict(cursor.fetchall())

    final_items = [
        # Activos vinculados a su estrategia
        ('asset_etf_vwra', 101, 'Vanguard FTSE All-World', strats['strat_long_term']),
        ('asset_fund_sp500', 102, 'Indexado S&P 500', strats['strat_long_term']),
        ('asset_cash_hysa', 201, 'Cuenta Ahorro Alto Rendimiento', strats['strat_liquidity']),
        ('asset_btc', 301, 'Bitcoin', strats['strat_alternative']),
        ('asset_mandatory_insurance', 401, 'Seguro Mandatorio', strats['strat_backup']),
        
        # Instituciones
        ('inst_ibkr', 501, 'Interactive Brokers', roots['cat_institutions']),
        ('inst_binance', 502, 'Binance', roots['cat_institutions']),
        ('inst_local_bank', 503, 'Banco Local', roots['cat_institutions']),
        ('inst_hapi', 504, 'Hapi', roots['cat_institutions']),
        ('inst_inversion_fund', 505, 'Fondo de Inversión', roots['cat_institutions']),

        # Redes (Fricción)
        ('net_swift', 601, 'Transferencia SWIFT', roots['cat_networks']),
        ('net_ach', 602, 'Transferencia ACH', roots['cat_networks']),
        ('net_crypto_trc20', 603, 'Red Tron (TRC20)', roots['cat_networks']),
        ('net_crypto_erc20', 604, 'Red Ethereum (ERC20)', roots['cat_networks']),
        ('net_crypto_bep20', 605, 'Red Binance Smart Chain (BEP20)', roots['cat_networks']),
        ('net_crypto_solana', 606, 'Red Solana', roots['cat_networks']),
        ('net_crypto_avalanche', 607, 'Red Avalanche', roots['cat_networks']),
        # Redes Adicionales
        ('net_internal_transfer', 608, 'Transferencia Interna', roots['cat_networks']),
        ('net_card_payment', 609, 'Pago con Tarjeta', roots['cat_networks']),

        # Divisas
        ('cur_usd', 701, 'Dólar Estadounidense', roots['cat_currencies']),
        ('cur_eur', 702, 'Euro', roots['cat_currencies']),
        ('cur_ars', 703, 'Peso Argentino', roots['cat_currencies']),
        ('cur_mxn', 704, 'Peso Mexicano', roots['cat_currencies']),

        # Clases de Activo (Para diversificación)
        ('class_equity', 801, 'Renta Variable', roots['cat_asset_class']),
        ('class_fixed_income', 802, 'Renta Fija', roots['cat_asset_class']),
        ('class_cash', 803, 'Efectivo y Equivalentes', roots['cat_asset_class']),
        ('class_crypto', 804, 'Criptoactivos', roots['cat_asset_class']),
    ]
    cursor.executemany('INSERT OR IGNORE INTO catalog (code, value, description, parent_id) VALUES (?, ?, ?, ?)', final_items)

    conn.commit()
    conn.close()
    print("Database initialized with normalized catalogs.")

# Ejecutamos la función
if __name__ == "__main__":
    initialize_database()