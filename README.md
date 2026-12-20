# InspectWise

[Türkçe](README_TR.md) · [Reproduction](docs/v2/installation.md) · [Evidence](docs/v2/final_results.md) · [Demo](docs/v2/demo_guide.md)

InspectWise studies how to spend a shared transmission budget when a small preview may hide useful surface detail. A CPU-based AutoGluon Tabular classifier examines each quality level. The controller can keep the low-quality decision or request another full image. The web application runs locally with FastAPI and React.

## Live Inference Lab

Open **Gerçek görüntü analizi** in [V2](http://127.0.0.1:5182/v2) and upload 1–20 JPEG or PNG files. Local CPU predictors classify all low-quality previews, then run additional inference only for the levels selected under the shared budget. Compare policies independently and download a demo JSON report.

[![Real Kolektor inference on a synthetic surface with three JPEG previews](docs/assets/ui/live-qualities.png)](docs/assets/ui/live-monitor.png)

The Chrome capture shows a synthetic surface. The model selected medium quality and the high-quality preview received no prediction in that run. The [NEU decision monitor](docs/assets/ui/live-monitor.png) uses two copies of the synthetic input. These examples are excluded from academic results. NEU has no defect-free class.

[Two-minute demo](docs/live_inference/demo_guide.md) · [Architecture](docs/live_inference/architecture.md) · [API](docs/live_inference/api.md) · [Verification](docs/live_inference/verification.md) · [Limitations](docs/live_inference/limitations.md)

## V2 workspace

[![KolektorSDD2 results at a 20% extra budget](docs/assets/ui/overview.png)](docs/v2/final_results.md)

| [Inspection line simulation](docs/v2/demo_guide.md) | [AutoML selection](docs/v2/installation.md) |
|---|---|
| ![Line before playback](docs/assets/ui/line.png) | ![Recorded validation results](docs/assets/ui/automl.png) |

These Chrome screenshots show the idle line and recorded experimental results. **20’li demo** replays decisions on local development images with simulated network time.

## Decision architecture

![V1 and V2 decisions](docs/v2/architecture.png)

## What the experiments found

Each adaptive policy paid for every low-quality JPEG, eight metadata bytes per image and all requested files. The primary extra budget was 20% of full-resolution JPEG Q90 bytes per micro-batch. Direct transfers are separate references. The first comparison is between policies using the same V2 classifiers.

|KSDD2 official test, 1,004 images|Balanced accuracy|Defect recall|Macro F1|Bytes/image|
|---|---:|---:|---:|---:|
|Development-selected entropy control|82.02%|68.18%|0.8177|3,115|
|V2 learned gain per byte|83.55%|70.91%|0.8329|1,514|
|Direct medium quality|86.48%|80.91%|0.8032|4,479|

V2 gained 1.53 percentage points of balanced accuracy over the prespecified control (paired batch bootstrap 95% CI 0.23 to 3.17 points, exact two-sided permutation p = 0.0485). The exploratory 13-comparison Holm adjustment gave p = 0.533 for that contrast. V2 missed 32 of 110 defects. Direct medium quality missed 21. The result does not establish general superiority or production safety.

The earlier NEU experiment classifies six defect types. Its test set was already known. Exploratory replay at the same extra byte cap gave V1 95.83% accuracy and V2 98.33%. Classifiers and codecs changed. These figures describe the complete systems. KSDD2 models were retrained for binary classification.

## Decision rule

For each action, estimate the probability of correcting an error minus the probability of breaking a correct prediction. Training targets come from three out-of-fold predictions per original across quality levels. The static objective maximizes summed estimated gain under the byte cap with at most one action per item. NEU used regression with multiple-choice knapsack. KSDD2 selected two event models and greedy positive gain per byte. Explicit risk penalties, ranking and sequential policies remain research candidates.

The novel question is whether learned utility justifies the cost of full retransmission across tasks. The correctness target builds on [Diff-01](https://arxiv.org/abs/2307.02764). See [prior work](docs/v2/literature_review.md), [NEU](https://doi.org/10.1016/j.apsusc.2013.09.002), [KSDD2](https://www.vicos.si/resources/kolektorsdd2/) and [AutoGluon](https://arxiv.org/abs/2003.06505).

## Run locally

Verified on Apple M2, Python 3.12.1 and Node 20.20.2. Use the [installation guide](docs/v2/installation.md) for fresh installation, authorized data acquisition and training. The repository excludes raw data and model binaries. With local artifacts in place, run the two commands in separate terminals.

```sh
scripts/run -m uvicorn backend.main:app --host 127.0.0.1 --port 8012
INSPECTWISE_API=http://127.0.0.1:8012 npm --prefix frontend run dev -- --host 127.0.0.1 --port 5182 --strictPort
```

Open [V2](http://127.0.0.1:5182/v2) or [V1](http://127.0.0.1:5182/). The demo replays decisions on development images. Network latency is simulated. Run Python tests with scripts/run -m pytest -q and frontend checks with npm --prefix frontend test and npm --prefix frontend run build.

![KSDD2 study](docs/v2/ks_balanced.png)

[Limitations](docs/v2/limitations.md) · [Statistics](docs/v2/statistical_analysis.md) · [Model cards](docs/v2/model_cards.md) · [V1 record](docs/progress.md)
