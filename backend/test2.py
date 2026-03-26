from database import get_graph_data, execute_chat

def test_graph():
    print("Testing get_graph_data...")
    try:
        data = get_graph_data()
        print(f"Nodes: {len(data['nodes'])}, Edges: {len(data['edges'])}")
        # Print a few to check structure
        print(data['nodes'][:2])
        print(data['edges'][:2])
    except Exception as e:
        print(f"Graph Error: {e}")

def test_chat():
    print("\nTesting execute_chat...")
    try:
        response = execute_chat("List the top 5 business partners")
        print("Chat Response Keys:", response.keys())
        print("SQL:", response.get('sql'))
        print("Answer:", response.get('answer'))
    except Exception as e:
        print(f"Chat Error: {e}")

if __name__ == '__main__':
    test_graph()
    test_chat()
