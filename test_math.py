import sys
import app_math

QUIET = "--quiet" in sys.argv or "-q" in sys.argv

# --- ruído simulado -----------------------------------------------------------
if not QUIET:
    for i in range(1, 301):
        print(f"Mocking data block {i}... OK")

# --- testes -------------------------------------------------------------------
failures = []

def check(label, got, expected):
    if got == expected:
        if not QUIET:
            print(f"  PASS  {label}")
    else:
        failures.append(f"  FAIL  {label}: expected {expected!r}, got {got!r}")

check("add(2, 3)",      app_math.add(2, 3),      5)
check("multiply(4, 5)", app_math.multiply(4, 5), 20)

try:
    result = app_math.divide(10, 0)
    check("divide(10, 0)", result, 0)
except ZeroDivisionError:
    failures.append("  FAIL  divide(10, 0): raised ZeroDivisionError instead of returning 0")

# --- resultado ----------------------------------------------------------------
if failures:
    print("\n=== FALHAS ===")
    for f in failures:
        print(f)
    sys.exit(1)
else:
    print("Todos os testes passaram.")
    sys.exit(0)
