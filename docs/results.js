// Written by scripts/site.mjs from bench/results.json.
export default {
  "date": "2026-12-24",
  "machine": "Apple M2 Max",
  "web3": "1.99.0",
  "unit": "microseconds per call, median of nine rounds",
  "runs": [
    {
      "name": "node 25",
      "version": "25.9.0",
      "jobs": {
        "getAssociatedTokenAddressSync": {
          "before": 270.71,
          "after": 9.79
        },
        "findProgramAddressSync": {
          "before": 199.23,
          "after": 7.49
        },
        "isOnCurve": {
          "before": 85.42,
          "after": 2.58
        }
      }
    },
    {
      "name": "node 24",
      "version": "24.13.0",
      "jobs": {
        "getAssociatedTokenAddressSync": {
          "before": 232.53,
          "after": 8.87
        },
        "findProgramAddressSync": {
          "before": 159.43,
          "after": 6.73
        },
        "isOnCurve": {
          "before": 74.36,
          "after": 2.37
        }
      }
    },
    {
      "name": "node 22",
      "version": "22.23.4",
      "jobs": {
        "getAssociatedTokenAddressSync": {
          "before": 232.15,
          "after": 8.53
        },
        "findProgramAddressSync": {
          "before": 160.6,
          "after": 6.33
        },
        "isOnCurve": {
          "before": 73.69,
          "after": 2.21
        }
      }
    },
    {
      "name": "chrome 159",
      "version": "159.0.0.0",
      "jobs": {
        "getAssociatedTokenAddressSync": {
          "before": 58.8,
          "after": 9.1
        },
        "findProgramAddressSync": {
          "before": 43.9,
          "after": 6.6
        },
        "isOnCurve": {
          "before": 14.6,
          "after": 2.4
        }
      }
    },
    {
      "name": "bun 1.3",
      "version": "1.3.11",
      "jobs": {
        "getAssociatedTokenAddressSync": {
          "before": 150.76,
          "after": 8.79
        },
        "findProgramAddressSync": {
          "before": 119.81,
          "after": 7.11
        },
        "isOnCurve": {
          "before": 43.5,
          "after": 2.11
        }
      }
    }
  ]
};
