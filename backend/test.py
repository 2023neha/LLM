import sqlite3

conn = sqlite3.connect('sap.db')
cursor = conn.cursor()

cursor.execute("SELECT name FROM sqlite_master WHERE type='table'")
tables = cursor.fetchall()

if not tables:
    print("No tables found in the database.")
else:
    for table_name in tables:
        table_name = table_name[0]
        cursor.execute(f"SELECT COUNT(*) from {table_name}")
        count = cursor.fetchone()[0]
        print(f"Table: {table_name}, Rows: {count}")

conn.close()
