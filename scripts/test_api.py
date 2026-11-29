import requests
import json

base = 'http://localhost:5000'
tests = [
    '/api/health',
    '/api/dashboard/summary',
    '/api/filters',
    '/api/projects?page=1&page_size=3',
    '/api/projects?search=Bihar&page_size=2',
    '/api/anomalies?page=1&page_size=3',
    '/api/analytics/financial',
    '/api/analytics/risk',
    '/api/projects?risk_level=CRITICAL&page_size=3',
]

print("=" * 60)
print("MPLADS Flask API — Endpoint Tests")
print("=" * 60)

all_passed = True
for path in tests:
    try:
        r = requests.get(base + path, timeout=10)
        d = r.json()
        ok = d.get('success', False)
        status = "PASS" if ok else "FAIL"
        print(f"[{r.status_code}] {status}  {path}")
        if not ok:
            print("     ERROR:", d.get('error'))
            all_passed = False
        else:
            # Print one useful piece of info per endpoint
            data = d.get('data', {})
            if 'totals' in data:
                print(f"     Records: {data['totals'].get('total_records')}, Anomalies flagged: {data['anomaly_counts'].get('flagged_count')}")
            elif 'pagination' in data:
                p = data['pagination']
                print(f"     Total matching: {p['total']}, Page: {p['page']}/{p['total_pages']}")
            elif 'level_distribution' in data:
                for lvl in data['level_distribution']:
                    print(f"     {lvl['risk_level']}: {lvl['count']} records")
    except Exception as e:
        print(f"[ERR] FAIL  {path}")
        print(f"      {e}")
        all_passed = False

print()
print("All tests passed!" if all_passed else "Some tests FAILED — check errors above.")
