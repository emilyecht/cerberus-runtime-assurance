"""Run Emily Echterhoff's unmodified design-time engine on the local AC-01 model."""
from copy import deepcopy
import hashlib
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
REF = ROOT.parent
sys.path.insert(0, str(REF / "src"))
from cerberus_fcoi import analyze_model, parse_model


def comparison():
    model = parse_model((ROOT / "models/ac01.json").read_text(encoding="utf-8"))
    separate = deepcopy(model)
    separate["model_id"] += "-separate"
    separate["assumptions"][1] = "Hypothetical separate estimator roots with no modeled coupling."
    separate["root_causes"][0]["description"] = "Pilot position error"
    separate["root_causes"].append(dict(id="alternate", description="Watchdog position error", evidence_refs=[]))
    separate["nodes"].append(dict(id="alternate", type="basic_event", root_cause="alternate", mechanism_refs=[]))
    next(n for n in separate["nodes"] if n["id"] == "miss")["inputs"] = ["alternate", "checking"]
    return {"shared": analyze_model(model), "separate": analyze_model(separate)}


if __name__ == "__main__":
    schema = (REF / "src/cerberus_fcoi/model-v1.schema.json").read_bytes()
    pin = (REF / "schemas/fcoi-model-v1.sha256").read_text().split()[0]
    if hashlib.sha256(schema.replace(b"\r\n", b"\n")).hexdigest() != pin:
        sys.exit("Unexpected upstream schema digest after LF normalization")
    output = json.dumps(comparison(), sort_keys=True, indent=2, allow_nan=False) + "\n"
    path = ROOT / "models/ac01.report.json"
    if "--check" in sys.argv:
        if path.read_text(encoding="utf-8") != output:
            sys.exit("Structural report is stale")
        print("Structural report reproduced")
    else:
        path.write_text(output, encoding="utf-8")
