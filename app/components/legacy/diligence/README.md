# Legacy DealDive UI (dormant)

`CompanyGrid.tsx` and `MemoView.tsx` were the original investor-diligence dashboard.
They are **not imported** by the main `app/page.tsx` (Weekend Planner). Keep them
for reference or if `FEATURE_DILIGENCE_ENABLED=true` and you wire a separate route
later.

Do not import from here in new planner code without a deliberate migration.
