import sqlite3
import os
from google import genai
from dotenv import load_dotenv
import pandas as pd
import json
import ast

load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")
client = genai.Client(api_key=api_key) if api_key else None

DB_PATH = "sap.db"

FALLBACK_MODELS = [
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash-lite",
    "gemini-flash-latest",
    "gemini-1.5-flash-8b",
    "gemini-pro-latest",
    "gemini-2.5-flash",
    "gemini-2.0-flash"
]

def generate_with_fallback(prompt):
    if not client:
        raise Exception("API key is missing or invalid.")
    last_error = None
    for model_name in FALLBACK_MODELS:
        try:
            return client.models.generate_content(model=model_name, contents=prompt)
        except Exception as e:
            last_error = e
            error_msg = str(e).lower()
            if "429" in error_msg or "quota" in error_msg or "404" in error_msg:
                continue
            raise e
    raise Exception(f"All models exhausted quotas. Last error: {last_error}")

def get_db_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def get_graph_data():
    conn = sqlite3.connect(DB_PATH)
    
    # We'll extract a bounded set of interconnected entity instances to visualize the graph.
    # E.g. 20 Sales Orders and all their related deliveries, billings, and customers.
    nodes = []
    edges = []
    added_nodes = set()
    
    def add_node(node_id, label, group, properties=None):
        if str(node_id) not in added_nodes and node_id:
            nodes.append({"id": str(node_id), "name": label, "val": 1, "group": group, "properties": properties or {}})
            added_nodes.add(str(node_id))
            
    def add_edge(source, target, label):
        if source and target and str(source) in added_nodes and str(target) in added_nodes:
            edges.append({"source": str(source), "target": str(target), "name": label})
            
    # Add Master Data
    df_bp = pd.read_sql("SELECT businessPartner, businessPartnerFullName, businessPartnerCategory FROM business_partners LIMIT 50", conn)
    for _, r in df_bp.iterrows():
        add_node(f"BP_{r['businessPartner']}", str(r['businessPartnerFullName']), "Customer")

    # Add Sales Orders
    df_so = pd.read_sql("SELECT salesOrder, soldToParty, totalNetAmount, transactionCurrency FROM sales_order_headers LIMIT 30", conn)
    for _, r in df_so.iterrows():
        so_id = f"SO_{r['salesOrder']}"
        bp_id = f"BP_{r['soldToParty']}"
        add_node(so_id, f"Order {r['salesOrder']}", "SalesOrder", {"NetAmount": r['totalNetAmount']})
        if bp_id in added_nodes:
            add_edge(bp_id, so_id, "PLACED_ORDER")

    so_ids = df_so['salesOrder'].tolist()
    if so_ids:
        in_clause = ",".join(map(str, so_ids))
        
        # Deliveries based on SO
        df_del = pd.read_sql(f"""
            SELECT DISTINCT h.deliveryDocument, i.referenceSdDocument 
            FROM outbound_delivery_headers h
            JOIN outbound_delivery_items i ON h.deliveryDocument = i.deliveryDocument
            WHERE i.referenceSdDocument IN ({in_clause})
        """, conn)
        
        for _, r in df_del.iterrows():
            del_id = f"DEL_{r['deliveryDocument']}"
            so_id = f"SO_{r['referenceSdDocument']}"
            add_node(del_id, f"Delivery {r['deliveryDocument']}", "Delivery")
            add_edge(so_id, del_id, "HAS_DELIVERY")

        # Billings based on SO / Delivery
        df_bill = pd.read_sql(f"""
            SELECT DISTINCT h.billingDocument, i.referenceSdDocument
            FROM billing_document_headers h
            JOIN billing_document_items i ON h.billingDocument = i.billingDocument
            WHERE i.referenceSdDocument IN ({in_clause}) OR 
                  i.referenceSdDocument IN (SELECT deliveryDocument FROM outbound_delivery_items WHERE referenceSdDocument IN ({in_clause}))
        """, conn)

        for _, r in df_bill.iterrows():
            bill_id = f"BILL_{r['billingDocument']}"
            ref_id = str(r['referenceSdDocument'])
            add_node(bill_id, f"Invoice {r['billingDocument']}", "Billing")
            
            # The reference could be SO or Delivery
            if f"SO_{ref_id}" in added_nodes:
                add_edge(f"SO_{ref_id}", bill_id, "HAS_INVOICE")
            elif f"DEL_{ref_id}" in added_nodes:
                add_edge(f"DEL_{ref_id}", bill_id, "BILLED_FROM")

    conn.close()
    return {"nodes": nodes, "edges": edges}


def nl_to_sql(query: str):
    schema_path = "schema.txt"
    try:
        with open(schema_path, "r", encoding="utf-8") as f:
            full_schema = f.read()
    except Exception as e:
        full_schema = f"Schema file not found: {e}"

    schema_context = f"""
    You are an elite AI Data Analyst specializing in SAP Order-to-Cash processes. 
    You are translating natural language into SQLite queries.
    
    IMPORTANT RULES:
    1. Respond ONLY with a valid JSON object containing exactly two keys: "sql" (the SQL query string) and "explanation" (a brief explanation of what the query does).
    2. Write efficient, perfectly formatted SQLite.
    3. If the user query is unrelated to the dataset (e.g. general knowledge, coding, writing), set "sql" to empty "" and set "explanation" to "I am specialized strictly in answering questions about this SAP dataset."
    4. Do NOT wrap the JSON in markdown code blocks (` ```json ... ``` `). Output RAW JSON only.
    5. Strictly utilize the exact table names and columns from the SCHEMA below. Look at the sample rows for context on value formatting.
    
    DETAILED SCHEMA (WITH SAMPLES):
{full_schema}
    """
    
    prompt = schema_context + f"\n\nUSER QUERY: {query}\n\nOUTPUT STRICT JSON:"
    
    try:
        response = generate_with_fallback(prompt)
        text = response.text.replace('```json', '').replace('```', '').strip()
        data = json.loads(text)
        return data.get("sql", ""), data.get("explanation", "")
    except Exception as e:
        print("LLM Parsing Error:", e)
        return "", f"AI Assistant could not process this request due to quota limitations. Detailed Error: {str(e)}"

def execute_chat(query: str):
    sql_query, explanation = nl_to_sql(query)
    
    if not sql_query:
        return {"query": query, "sql": "", "results": [], "answer": explanation}
        
    conn = get_db_connection()
    try:
        df = pd.read_sql(sql_query, conn)
        results = df.head(50).to_dict(orient="records")
        
        # Synthesize a final answer using LLM
        synth_prompt = f"User asked: {query}\n\nSQL Used: {sql_query}\n\nData retrieved:\n{df.head(15).to_string()}\n\nWrite a highly professional, concise, and engaging natural language response answering the user based on this data. Use Markdown if necessary. Do not show the SQL."
        synth_resp = generate_with_fallback(synth_prompt)
        final_answer = synth_resp.text.strip()
        
        return {
            "query": query,
            "sql": sql_query,
            "results": results,
            "answer": final_answer
        }
    except Exception as e:
        error_msg = str(e)
        if "429" in error_msg or "quota" in error_msg.lower():
            friendly_err = "⚠️ API Quota Exceeded! Your Gemini free tier key has hit its limit right now. Please wait a few minutes or switch API keys."
        else:
            friendly_err = f"Error executing query: {error_msg}"
            
        return {
            "query": query,
            "sql": sql_query,
            "results": [],
            "answer": friendly_err
        }
    finally:
        conn.close()
