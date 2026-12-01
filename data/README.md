# Dataset acquisition

Use the CC0 1.0 scalar telemetry release of Cerdà-Alabern and Iuhasz (2023), [Harvard Dataverse 10.7910/DVN/NKTFZM](https://doi.org/10.7910/DVN/NKTFZM), version 1.2, file ID `7080709` (`dataset_meshmon.gz`, 41,587,855 bytes). Cite the [Data in Brief paper](https://doi.org/10.1016/j.dib.2023.109342). Do not download the topology pickle for this pipeline.

From the project root (create `data/raw` first):

```sh
curl --fail --location --retry 2 https://dataverse.harvard.edu/api/access/datafile/7080709 --output data/raw/dataset_meshmon.gz
uv run python -m ml.campusnet.study --out artifacts/reproduced --artifact artifacts/reproduced/mesh-model.json
```

On Windows, use `curl.exe` to avoid the PowerShell alias. The study checks the pinned Dataverse MD5 `0c5345365c92cdc275e6ddc1ba65708c` for version identity before reading CSV. Keep the raw archive unchanged and untracked. A local rebuild should use a separate output path: the packaged model is immutable within its registered version, and low-order numeric bits can vary across systems. See the [data card](../docs/data-card.md) and [protocol](../docs/research-protocol.md).
