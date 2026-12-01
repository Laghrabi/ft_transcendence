I'll share with u the whole files and folders that i've built , to let u understood the method that i've worked with in my part

backend/workflow/
├── apps.py                 # Registers the "workflow" Django app configuration
├── models.py               # Layer 1: PostgreSQL tables, enums, indexes, & state definitions
├── permissions.py          # Layer 2: Case-level visibility & queryset filtering
├── services/               # Layer 3: Transactional business rules, locks, & audit hooks
│   ├── __init__.py
│   ├── cases.py            # Create, update, close, and reopen Cases
│   ├── tasks.py            # Create/assign, update, start, complete, reassign, & cancel Tasks
│   └── blockers.py         # Report and resolve Blockers with automatic task pause/resume
├── serializers.py          # Layer 4a: Input validation & nested read-only JSON responses
├── views.py                # Layer 4b: Thin DRF APIViews (auth, access checks, query optimization)
└── urls.py                 # Layer 4c: REST endpoint routing