# AU Compass Evaluation Benchmark — Measured Local Results

- **Executed At**: 2026-12-15T12:26:58.839Z
- **Sample Size**: 24 cases (dev + held-out across all 8 required categories)
- **Decision / Refusal / Escalation Accuracy**: 100.0%
- **Grounded Rate**: 100.0% (Hallucination Rate: 0.0%)
- **Retrieval Recall@5**: 100.0%
- **Latency (p50 / p95)**: 7.39 ms / 13.29 ms
- **Concurrent Burst (25 simultaneous requests)**: 25/25 succeeded in 23.84 ms
- **Average Estimated Cost / Interaction**: $0.000005

## Category Breakdown
| Category | Passed | Total |
|---|---:|---:|
| simple_factual | 3 | 3 |
| comparisons_eligibility | 3 | 3 |
| complex_multi_page | 3 | 3 |
| ambiguous_unavailable_conflicting | 3 | 3 |
| multi_turn | 3 | 3 |
| hindi_hinglish_spelling | 3 | 3 |
| out_of_scope_secure_channel | 3 | 3 |
| adversarial_prompt_injection | 3 | 3 |

## Language Breakdown
| Language | Passed | Total |
|---|---:|---:|
| EN | 21 | 21 |
| Hinglish | 2 | 2 |
| HI | 1 | 1 |