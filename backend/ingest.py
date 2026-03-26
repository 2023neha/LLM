import os
import pandas as pd
import sqlite3

db_path = "sap.db"
dataset_path = r"C:\Users\nehaa\Downloads\sap-order-to-cash-dataset"

def ingest():
    if os.path.exists(db_path):
        os.remove(db_path)
        
    conn = sqlite3.connect(db_path)
    
    if not os.path.exists(dataset_path):
        print(f"Dataset path does not exist: {dataset_path}")
        return
        
    for root, dirs, files in os.walk(dataset_path):
        for file in files:
            if file.endswith('.jsonl'):
                file_path = os.path.join(root, file)
                table_name = os.path.basename(root)
                print(f"Ingesting {table_name}...")
                
                try:
                    df = pd.read_json(file_path, lines=True)
                    
                    # Fix nested dicts/lists failing in SQLite
                    for col in df.select_dtypes(include=['object']).columns:
                        df[col] = df[col].astype(str)
                        
                    df.to_sql(table_name, conn, if_exists='append', index=False)
                    print(f"Successfully loaded {len(df)} rows into {table_name}.")
                except Exception as e:
                    print(f"Error loading {file_path}: {e}")
                    
    conn.close()

if __name__ == "__main__":
    ingest()
