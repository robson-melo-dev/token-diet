"""
benchmark_env.py — Token-Diet Benchmark Generator

Gera dois arquivos:
  app_math.py   — funções matemáticas com bug intencional (divisão por zero)
  test_math.py  — suite de testes "ruidosa" por padrão; suporta --quiet / -q
"""

APP_MATH_SRC = '''\
def add(a, b):
    return a + b


def multiply(a, b):
    return a * b


def divide(a, b):
    # BUG: não há guarda para b == 0
    return a / b
'''

TEST_MATH_SRC = '''\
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
    failures.append("  FAIL  divide(10, 0): expected ZeroDivisionError, got " + repr(result))
except ZeroDivisionError:
    if not QUIET:
        print("  PASS  divide(10, 0) raised ZeroDivisionError (bug confirmed)")
    failures.append("  FAIL  divide(10, 0): ZeroDivisionError — bug intencional detectado")

# --- resultado ----------------------------------------------------------------
if failures:
    print("\\n=== FALHAS ===")
    for f in failures:
        print(f)
    sys.exit(1)
else:
    print("Todos os testes passaram.")
    sys.exit(0)
'''


def main():
    with open("app_math.py", "w", encoding="utf-8") as f:
        f.write(APP_MATH_SRC)
    print("Gerado: app_math.py")

    with open("test_math.py", "w", encoding="utf-8") as f:
        f.write(TEST_MATH_SRC)
    print("Gerado: test_math.py")

    print()
    print("Uso:")
    print("  python test_math.py          # modo ruidoso (300 linhas de mock)")
    print("  python test_math.py --quiet  # modo silencioso (apenas resultado)")


if __name__ == "__main__":
    main()
