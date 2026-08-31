# Database flow

```mermaid
flowchart LR
    subgraph Boot
        Main[main.ts] --> Init[initStore]
        Init --> Load[loadData]
        Load -->|file exists| Parse[JSON.parse]
        Load -->|file missing| Seed[getSeedData]
        Seed --> Hash[bcrypt any plaintext passwords]
        Hash --> Save1[saveData]
        Parse --> Store
        Save1 --> Store
    end

    Store[(inMemoryStore<br/>17 arrays + idCounters)]

    subgraph Mutation
        Repo[Repository.method] -->|mutate| Store
        Repo -->|persist| Save[saveData → fs.writeFileSync]
        Save --> File[(backend/data/byteflow-data.json)]
    end

    subgraph Read
        Ctrl[Controller] --> Svc[Service] --> Repo2[Repository.read]
        Repo2 --> Store
    end
```

Notes:
- No SQL, no transactions, no indexes.
- Every mutation writes the full file synchronously.
- The in-memory store IS the cache.
