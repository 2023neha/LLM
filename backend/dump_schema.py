import sqlite3

def dump_schema():
    conn = sqlite3.connect("sap.db")
    cursor = conn.cursor()
    cursor.execute("SELECT name, sql FROM sqlite_master WHERE type='table'")
    tables = cursor.fetchall()

    with open("schema.txt", "w", encoding="utf-8") as f:
        for name, sql in tables:
            f.write(f"--- Table: {name} ---\n")
            f.write(f"{sql}\n\n")
            
            # also write 1 row of sample data to understand the content
            try:
                cursor.execute(f"SELECT * FROM {name} LIMIT 1")
                row = cursor.fetchone()
                columns = [desc[0] for desc in cursor.description]
                if row:
                    f.write("Sample row:\n")
                    f.write(str(dict(zip(columns, row))) + "\n")
            except Exception as e:
                pass
            f.write("\n")
            
    conn.close()

if __name__ == "__main__":
    dump_schema()
