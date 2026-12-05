# skills/ 技能树与工具构成标注

扫描时间：2026-11-26 15:56　根目录：`skills/`　技能总数：**329**

## 一、判定口径

| 标记 | 含义 | 判据 |
| --- | --- | --- |
| 📄 纯 md | 目录内全部文件都是 `.md` | 只有 `SKILL.md` 和 `references/*.md` 等说明文字，没有任何其他类型文件 |
| 📝 无代码 | 有 md 以外的资源，但没有可执行代码 | 典型是 `manifest.yaml`（声明所需 MATLAB 工具箱 / MCP 工具）、图片、模板、schema、`LICENSE` 等 |
| 🔧 含代码 | 目录内有可执行代码 | `.py` `.m` `.p` `.mjs` `.js` `.sh` `.jsx` `.go` `.c` `.ssc` `.r` 等，多位于 `scripts/`、`tools/`、`renderers/` |

## 二、总览

| 分组 | 技能数 | 📄 纯 md | 📝 无代码 | 🔧 含代码 |
| --- | ---: | ---: | ---: | ---: |
| engineering/ | 230 | 2 | 175 | 53 |
| office/ | 47 | 34 | 2 | 11 |
| research/ | 52 | 14 | 12 | 26 |
| **合计** | **329** | **50** | **189** | **90** |

结论：**没有任何工具代码的技能共 239 个**，其中严格“只有 md 文件”的 50 个，另外 189 个带 `manifest.yaml`／图片／模板等非代码资源；带代码工具的 90 个。

## 三、技能树（逐技能标注）

```text
├── engineering/ [230：📄2 📝175 🔧53]
│   ├── matlab/ [157：📄0 📝124 🔧33]
│   │   ├── aerospace/ [2：📄0 📝2 🔧0]
│   │   │   ├── matlab-compute-aerospace-environment 📝 md×1 + .yaml
│   │   │   └── matlab-convert-aerospace-coordinates 📝 md×4 + .yaml
│   │   ├── ai-and-statistics/ [10：📄0 📝3 🔧7]
│   │   │   ├── matlab-analyze-reliability 📝 md×2 + .yaml
│   │   │   ├── matlab-classify-tabular-data 🔧 代码×40（m/p）：53 个文件
│   │   │   ├── matlab-deploy-embedded-ai 📝 md×25 + .yaml
│   │   │   ├── matlab-engineer-tabular-features 🔧 代码×51（m/p）：63 个文件
│   │   │   ├── matlab-fit-curve 🔧 代码×2（p）：7 个文件
│   │   │   ├── matlab-import-external-ai-model 🔧 代码×1（m）：10 个文件
│   │   │   ├── matlab-interpret-machine-learning-model 🔧 代码×1（m）：9 个文件
│   │   │   ├── matlab-train-network 📝 md×13 + .yaml
│   │   │   ├── matlab-use-experiment-manager 🔧 代码×3（p）：12 个文件
│   │   │   └── matlab-use-machine-learning-apps 🔧 代码×16（p）：24 个文件
│   │   ├── automotive/ [9：📄0 📝5 🔧4]
│   │   │   ├── matlab-cosimulate-sumo-simulink 📝 md×1 + .yaml
│   │   │   ├── matlab-fit-tire-model 📝 md×8 + .yaml
│   │   │   ├── matlab-import-driving-data 📝 md×3 + .yaml
│   │   │   ├── matlab-use-ncap-protocol 📝 md×3 + .yaml
│   │   │   ├── matlab-use-scenario-builder 🔧 代码×4（m）：30 个文件
│   │   │   ├── roadrunner-author-scenario 🔧 代码×8（m/p）：26 个文件
│   │   │   ├── roadrunner-build-rrhd-map 🔧 代码×9（m）：45 个文件
│   │   │   ├── roadrunner-manage-project 🔧 代码×2（m）：4 个文件
│   │   │   └── roadrunner-simulate-scenario 📝 md×3 + .yaml
│   │   ├── cloud-solutions/ [1：📄0 📝1 🔧0]
│   │   │   └── matlab-share-content 📝 md×1 + .yaml
│   │   ├── code-generation/ [5：📄0 📝4 🔧1]
│   │   │   ├── matlab-deploy-ai-model 📝 md×15 + .yaml
│   │   │   ├── matlab-deploy-embedded-code 📝 md×3 + .yaml
│   │   │   ├── matlab-generate-code 📝 md×14 + .yaml
│   │   │   ├── matlab-optimize-gpu-codegen 🔧 代码×2（m/p）：5 个文件
│   │   │   └── matlab-review-fi-object-code 📝 md×1 + .yaml
│   │   ├── computational-biology/ [3：📄0 📝1 🔧2]
│   │   │   ├── simbiology-build-model 🔧 代码×14（p）：23 个文件
│   │   │   ├── simbiology-fit-model 📝 md×2 + .yaml
│   │   │   └── simbiology-simulate-model 🔧 代码×1（p）：5 个文件
│   │   ├── computational-finance/ [5：📄0 📝5 🔧0]
│   │   │   ├── matlab-access-datafeed 📝 md×7 + .yaml
│   │   │   ├── matlab-optimize-portfolio 📝 md×14 + .yaml
│   │   │   ├── matlab-price-instrument 📝 md×10 + .yaml
│   │   │   ├── matlab-specify-ssm 📝 md×4 + .yaml
│   │   │   └── matlab-use-spreadsheet-link 📝 md×1 + .yaml
│   │   ├── control-systems/ [3：📄0 📝2 🔧1]
│   │   │   ├── matlab-extract-battery-features 🔧 代码×5（m）：17 个文件
│   │   │   ├── matlab-extract-rotating-machinery-features 📝 md×6 + .yaml
│   │   │   └── matlab-identify-linear-system 📝 md×7 + .yaml
│   │   ├── image-processing-and-computer-vision/ [10：📄0 📝10 🔧0]
│   │   │   ├── matlab-analyze-spectral-images 📝 md×7 + .yaml
│   │   │   ├── matlab-display-image 📝 md×4 + .yaml
│   │   │   ├── matlab-display-volume 📝 md×1 + .yaml
│   │   │   ├── matlab-integrate-pytorch-vision 📝 md×11 + .yaml
│   │   │   ├── matlab-model-optics 📝 md×5 + .yaml
│   │   │   ├── matlab-process-images 📝 md×33 + .yaml
│   │   │   ├── matlab-read-write-point-cloud-file 📝 md×4 + .yaml
│   │   │   ├── matlab-recognize-text 📝 md×8 + .yaml
│   │   │   ├── matlab-register-point-clouds 📝 md×1 + .yaml
│   │   │   └── matlab-use-visual-inspection 📝 md×9 + .yaml
│   │   ├── math-and-optimization/ [3：📄0 📝3 🔧0]
│   │   │   ├── matlab-solve-optimization 📝 md×8 + .yaml
│   │   │   ├── matlab-solve-pde 📝 md×12 + .yaml
│   │   │   └── matlab-use-symbolic-math 📝 md×11 + .yaml
│   │   ├── matlab-app-building/ [3：📄0 📝2 🔧1]
│   │   │   ├── matlab-apply-theme 📝 md×4 + .yaml
│   │   │   ├── matlab-build-app 🔧 代码×10（m/p）：66 个文件
│   │   │   └── matlab-build-chart 📝 md×10 + .yaml
│   │   ├── matlab-core/ [6：📄0 📝4 🔧2]
│   │   │   ├── matlab-create-live-script 🔧 代码×1（p）：3 个文件
│   │   │   ├── matlab-debug-code 📝 md×1 + .yaml
│   │   │   ├── matlab-install-products 📝 md×2 + .yaml
│   │   │   ├── matlab-list-products 📝 md×1 + .yaml
│   │   │   ├── matlab-read-documentation 🔧 代码×6（p）：8 个文件
│   │   │   └── matlab-review-code 📝 md×1 + .yaml
│   │   ├── matlab-data-import-and-analysis/ [4：📄0 📝4 🔧0]
│   │   │   ├── matlab-analyze-data 📝 md×11 + .yaml
│   │   │   ├── matlab-choose-big-data-solution 📝 md×7 + .yaml
│   │   │   ├── matlab-import-export-data 📝 md×1 + .yaml
│   │   │   └── matlab-secure-credentials 📝 md×1 + .yaml
│   │   ├── matlab-external-language-interfaces/ [3：📄0 📝3 🔧0]
│   │   │   ├── matlab-call-python 📝 md×2 + .yaml
│   │   │   ├── matlab-configure-java 📝 md×3 + .yaml
│   │   │   └── matlab-upgrade-mex-ic 📝 md×3 + .yaml
│   │   ├── matlab-programming/ [1：📄0 📝1 🔧0]
│   │   │   └── matlab-validate-function-arguments 📝 md×5 + .yaml
│   │   ├── matlab-software-development/ [11：📄0 📝7 🔧4]
│   │   │   ├── matlab-configure-toml-project 📝 md×3 + .yaml
│   │   │   ├── matlab-instrument-opentelemetry-tracing 📝 md×2 + .yaml
│   │   │   ├── matlab-modernize-code 📝 md×11 + .yaml
│   │   │   ├── matlab-optimize-memory 📝 md×2 + .yaml
│   │   │   ├── matlab-optimize-performance 🔧 代码×12（m/p）：18 个文件
│   │   │   ├── matlab-package-toolbox 🔧 代码×4（m）：24 个文件
│   │   │   ├── matlab-run-tests 🔧 代码×1（m）：7 个文件
│   │   │   ├── matlab-use-package-manager 📝 md×2 + .yaml
│   │   │   ├── matlab-write-help 📝 md×1 + .yaml
│   │   │   ├── matlab-write-performance-tests 🔧 代码×2（m）：5 个文件
│   │   │   └── matlab-write-tests 📝 md×7 + .yaml
│   │   ├── parallel-computing/ [5：📄0 📝4 🔧1]
│   │   │   ├── matlab-diagnose-parfor 📝 md×2 + .yaml
│   │   │   ├── matlab-discover-clusters 🔧 代码×1（p）：3 个文件
│   │   │   ├── matlab-set-up-worker-state 📝 md×1 + .yaml
│   │   │   ├── matlab-setup-gpu 📝 md×1 + .yaml
│   │   │   └── matlab-use-thread-pool 📝 md×1 + .yaml
│   │   ├── radar/ [5：📄0 📝4 🔧1]
│   │   │   ├── matlab-design-radar 🔧 代码×5（p）：8 个文件
│   │   │   ├── matlab-design-radar-waveform 📝 md×6 + .yaml
│   │   │   ├── matlab-design-scenario 📝 md×9 + .yaml
│   │   │   ├── matlab-import-tracking-data 📝 md×10 + .yaml
│   │   │   └── matlab-simulate-radar-detections 📝 md×11 + .yaml
│   │   ├── reporting-and-database-access/ [4：📄0 📝4 🔧0]
│   │   │   ├── matlab-connect-databricks 📝 md×4 + .yaml
│   │   │   ├── matlab-generate-report 📝 md×10 + .yaml
│   │   │   ├── matlab-use-database 📝 md×7 + .yaml
│   │   │   └── matlab-use-duckdb 📝 md×6 + .yaml
│   │   ├── rf-and-mixed-signal/ [21：📄0 📝20 🔧1]
│   │   │   ├── matlab-analyze-ams-waveform 📝 md×1 + .yaml
│   │   │   ├── matlab-analyze-antenna-structures 📝 md×6 + .yaml
│   │   │   ├── matlab-analyze-em 📝 md×1 + .yaml
│   │   │   ├── matlab-analyze-pcb-pdn 📝 md×2 + .yaml
│   │   │   ├── matlab-assemble-pcb-layout 📝 md×2 + .yaml
│   │   │   ├── matlab-design-antenna 📝 md×7 + .yaml
│   │   │   ├── matlab-design-pcb-coupler 📝 md×1 + .yaml
│   │   │   ├── matlab-design-pcb-filter 📝 md×1 + .yaml
│   │   │   ├── matlab-design-pcb-passive 📝 md×2 + .yaml
│   │   │   ├── matlab-design-pcb-transmission-line 📝 md×2 + .yaml
│   │   │   ├── matlab-export-session-script 📝 md×1 + .yaml
│   │   │   ├── matlab-integrate-antenna 📝 md×5 + .yaml
│   │   │   ├── matlab-integrate-pcb-circuit 📝 md×1 + .yaml
│   │   │   ├── matlab-manage-pcb-material 📝 md×1 + .yaml
│   │   │   ├── matlab-model-ams-systems 🔧 代码×2（m）：12 个文件
│   │   │   ├── matlab-model-rf 📝 md×22 + .yaml
│   │   │   ├── matlab-model-serdes-systems 📝 md×12 + .yaml
│   │   │   ├── matlab-model-via 📝 md×1 + .yaml
│   │   │   ├── matlab-optimize-pcb-design 📝 md×1 + .yaml
│   │   │   ├── matlab-read-pcb-layout 📝 md×1 + .yaml
│   │   │   └── matlab-write-pcb-layout 📝 md×1 + .yaml
│   │   ├── robotics-and-autonomous-systems/ [6：📄0 📝6 🔧0]
│   │   │   ├── matlab-compute-gnss-position 📝 md×1 + .yaml
│   │   │   ├── matlab-connect-mavlink 📝 md×1 + .yaml
│   │   │   ├── matlab-create-uav-scenario 📝 md×1 + .yaml
│   │   │   ├── matlab-fuse-inertial-sensors 📝 md×5 + .yaml
│   │   │   ├── matlab-model-robot-kinematics 📝 md×6 + .yaml
│   │   │   └── matlab-plan-robot-motion 📝 md×3 + .yaml
│   │   ├── signal-processing/ [12：📄0 📝11 🔧1]
│   │   │   ├── matlab-analyze-spectrum 📝 md×13 + .yaml
│   │   │   ├── matlab-analyze-time-frequency-content 🔧 代码×6（m）：15 个文件
│   │   │   ├── matlab-configure-scope-object 📝 md×1 + .yaml
│   │   │   ├── matlab-design-adaptive-filter 📝 md×9 + .yaml
│   │   │   ├── matlab-design-digital-filter 📝 md×15 + .yaml
│   │   │   ├── matlab-design-dsphdl-ddc 📝 md×4 + .yaml
│   │   │   ├── matlab-evaluate-acoustic-metrics 📝 md×8 + .yaml
│   │   │   ├── matlab-extract-signal-features 📝 md×10 + .yaml
│   │   │   ├── matlab-play-record-audio 📝 md×1 + .yaml
│   │   │   ├── matlab-prepare-signal-data 📝 md×38 + .yaml
│   │   │   ├── matlab-process-streaming-audio 📝 md×2 + .yaml
│   │   │   └── matlab-write-audio-plugin 📝 md×6 + .yaml
│   │   ├── test-and-measurement/ [13：📄0 📝6 🔧7]
│   │   │   ├── matlab-build-industrial-hmi 🔧 代码×1（m）：18 个文件
│   │   │   ├── matlab-call-nidaqmx 📝 md×4 + .yaml
│   │   │   ├── matlab-connect-arduino 📝 md×1 + .yaml
│   │   │   ├── matlab-connect-bluetooth-low-energy-device 🔧 代码×1（m）：3 个文件
│   │   │   ├── matlab-create-custom-arduino-library 📝 md×4 + .yaml
│   │   │   ├── matlab-discover-hardware 🔧 代码×14（m/p）：16 个文件
│   │   │   ├── matlab-enhance-camera-image 🔧 代码×1（m）：6 个文件
│   │   │   ├── matlab-find-pi-assets 📝 md×2 + .yaml
│   │   │   ├── matlab-import-export-vehicle-data 📝 md×12 + .yaml
│   │   │   ├── matlab-modernize-daq 🔧 代码×1（m）：6 个文件
│   │   │   ├── matlab-use-cameras 📝 md×2 + .yaml
│   │   │   ├── matlab-use-opcua-client 🔧 代码×1（m）：9 个文件
│   │   │   └── matlab-use-vehicle-network 🔧 代码×11（p）：33 个文件
│   │   └── wireless-communications/ [12：📄0 📝12 🔧0]
│   │       ├── matlab-add-awgn 📝 md×3 + .yaml
│   │       ├── matlab-design-ofdm-system 📝 md×6 + .yaml
│   │       ├── matlab-detect-capture-usrp 📝 md×5 + .yaml
│   │       ├── matlab-generate-5g-waveform 📝 md×8 + .yaml
│   │       ├── matlab-generate-ble-waveform 📝 md×11 + .yaml
│   │       ├── matlab-generate-gnss-waveform 📝 md×8 + .yaml
│   │       ├── matlab-generate-wlan-waveform 📝 md×8 + .yaml
│   │       ├── matlab-set-up-usrp-radio 📝 md×3 + .yaml
│   │       ├── matlab-simulate-6g-system 📝 md×3 + .yaml
│   │       ├── matlab-simulate-bluetooth-network 📝 md×6 + .yaml
│   │       ├── matlab-simulate-wireless-network 📝 md×7 + .yaml
│   │       └── matlab-transmit-capture-usrp 📝 md×1 + .yaml
│   ├── playground/ [4：📄2 📝1 🔧1]
│   │   ├── matlab-performance-optimizer 📄 md×1
│   │   ├── matlab-uihtml-app-builder 📄 md×1
│   │   ├── matlab-uihtml-design 📝 md×10 + .html
│   │   └── simulink-test-sequence-from-ears 🔧 代码×18（m）：21 个文件
│   ├── polyspace/ [19：📄0 📝18 🔧1]
│   │   ├── generate-polyspace-test-xunit-tests 📝 md×3 + .yaml
│   │   ├── polyspace-agentic-toolkit-setup 📝 md×7 + .yaml
│   │   ├── polyspace-configure-build-options 📝 md×2 + .yaml
│   │   ├── polyspace-configure-checkers 📝 md×2 + .yaml
│   │   ├── polyspace-documentation-entry-points 📝 md×1 + .yaml
│   │   ├── polyspace-find-checker-documentation 📝 md×2 + .yaml
│   │   ├── polyspace-find-option-documentation 📝 md×2 + .yaml
│   │   ├── polyspace-fix-findings 📝 md×1 + .yaml
│   │   ├── polyspace-justify-in-code 📝 md×1 + .yaml
│   │   ├── polyspace-justify-in-database 📝 md×2 + .yaml
│   │   ├── polyspace-query-justification-catalog 📝 md×2 + .yaml
│   │   ├── polyspace-review-findings 📝 md×2 + .yaml
│   │   ├── resolve-polyspace-root 📝 md×1 + .yaml
│   │   ├── review-polyspace-code-prover-results 📝 md×2 + .yaml
│   │   ├── run-polyspace-as-you-code-analysis 📝 md×2 + .yaml
│   │   ├── run-polyspace-bug-finder-analysis 📝 md×2 + .yaml
│   │   ├── run-polyspace-code-prover-analysis 📝 md×2 + .yaml
│   │   ├── run-polyspace-test-xunit-tests 🔧 代码×1（c）：10 个文件
│   │   └── triage-orange-checks 📝 md×2 + .yaml
│   └── simulink/ [50：📄0 📝32 🔧18]
│       ├── aerospace/ [1：📄0 📝1 🔧0]
│       │   └── simulink-compose-multi-vehicle-system 📝 md×7 + .yaml
│       ├── code-generation/ [8：📄0 📝5 🔧3]
│       │   ├── simulink-author-classic-autosar-swc 📝 md×10 + .yaml
│       │   ├── simulink-configure-code-interfaces 🔧 代码×1（p）：6 个文件
│       │   ├── simulink-configure-model-for-code-generation 🔧 代码×1（p）：4 个文件
│       │   ├── simulink-customize-a2l 📝 md×6 + .yaml
│       │   ├── simulink-optimizing-embedded-code 🔧 代码×27（p）：36 个文件
│       │   ├── simulink-single-precision-conversion 📝 md×3 + .yaml
│       │   ├── slci-compatibility-analysis 📝 md×29 + .yaml
│       │   └── slci-inspection-incompatibility-analysis 📝 md×2 + .yaml
│       ├── control-systems/ [3：📄0 📝3 🔧0]
│       │   ├── simulink-control-motors 📝 md×64 + .yaml
│       │   ├── simulink-frequency-response 📝 md×1 + .yaml
│       │   └── simulink-linearize 📝 md×1 + .yaml
│       ├── model-based-design-core/ [12：📄0 📝11 🔧1]
│       │   ├── arranging-simulink-layouts 📝 md×2 + .yaml
│       │   ├── building-simulink-models 📝 md×4 + .yaml
│       │   ├── filing-bug-reports 📝 md×2 + .yaml
│       │   ├── generate-requirement-drafts 🔧 代码×1（m）：6 个文件
│       │   ├── managing-simulink-projects 📝 md×6 + .yaml
│       │   ├── setup-custom-libraries 📝 md×2 + .yaml
│       │   ├── simulating-simulink-models 📝 md×1 + .yaml
│       │   ├── simulink-curating-library-kg 📝 md×1 + .yaml
│       │   ├── simulink-sanitize-model 📝 md×2 + .yaml
│       │   ├── specifying-mbd-algorithms 📝 md×9 + .yaml
│       │   ├── specifying-plant-models 📝 md×6 + .yaml
│       │   └── stateflow-apply-layout 📝 md×3 + .yaml
│       ├── model-based-system-engineering/ [2：📄0 📝0 🔧2]
│       │   ├── building-architecture-models 🔧 代码×1（m）：7 个文件
│       │   └── simulink-manage-variant-configuration 🔧 代码×7（p）：15 个文件
│       ├── physical-modeling/ [2：📄0 📝0 🔧2]
│       │   ├── simscape-diagnose-simulation-error 🔧 代码×20（p）：29 个文件
│       │   └── simscape-write-ssc 🔧 代码×2（p/ssc）：33 个文件
│       ├── real-time-simulation-and-testing/ [4：📄0 📝4 🔧0]
│       │   ├── simulink-configure-real-time-model 📝 md×7 + .yaml
│       │   ├── simulink-configure-real-time-target 📝 md×7 + .yaml
│       │   ├── simulink-instrument-real-time-application 📝 md×6 + .yaml
│       │   └── simulink-run-real-time-application 📝 md×8 + .yaml
│       ├── signal-processing/ [1：📄0 📝1 🔧0]
│       │   └── simulink-streaming-dsp 📝 md×7 + .yaml
│       ├── simulink-block-and-blockset-authoring/ [1：📄0 📝0 🔧1]
│       │   └── simulink-create-block-icon 🔧 代码×33（p）：50 个文件
│       ├── simulink-environment-fundamentals/ [1：📄0 📝0 🔧1]
│       │   └── finding-simulink-examples 🔧 代码×1（p）：3 个文件
│       ├── simulink-modeling/ [2：📄0 📝2 🔧0]
│       │   ├── simulink-integrate-python-code 📝 md×4 + .yaml
│       │   └── simulink-use-c-function-block 📝 md×3 + .yaml
│       ├── simulink-simulation/ [4：📄0 📝3 🔧1]
│       │   ├── authoring-simulink-inputs 📝 md×3 + .yaml
│       │   ├── create-sdi-run 📝 md×3 + .yaml
│       │   ├── simulink-check-rapid-accelerator-compatibility 🔧 代码×2（p）：6 个文件
│       │   └── simulink-run-parallel-simulations 📝 md×8 + .yaml
│       └── verification-validation-and-test/ [9：📄0 📝2 🔧7]
│           ├── author-modeladvisor-checks 📝 md×21 + .yaml
│           ├── checking-model-compliance 🔧 代码×4（p）：9 个文件
│           ├── fix-sldv-incompatibility 🔧 代码×3（p）：7 个文件
│           ├── inject-faults 📝 md×7 + .yaml
│           ├── manage-safety-analysis 🔧 代码×1（p）：6 个文件
│           ├── resolve-design-errors 🔧 代码×14（p）：28 个文件
│           ├── simulink-collect-metrics 🔧 代码×1（p）：6 个文件
│           ├── simulink-explain-missing-coverage 🔧 代码×5（p）：12 个文件
│           └── testing-simulink-models 🔧 代码×18（p）：25 个文件
├── office/ [47：📄34 📝2 🔧11]
│   ├── archify 🔧 代码×103（js/mjs）：202 个文件
│   ├── frontend-slides 🔧 代码×4（js/py/sh）：82 个文件
│   ├── guizang-ppt-skill 🔧 代码×5（js/mjs）：35 个文件
│   ├── html-ppt 🔧 代码×25（js/sh）：238 个文件
│   ├── lark/ [28：📄24 📝1 🔧3]
│   │   ├── lark-approval 📄 md×17
│   │   ├── lark-apps 🔧 代码×8（js/jsx）：58 个文件
│   │   ├── lark-attendance 📄 md×1
│   │   ├── lark-base 📄 md×27
│   │   ├── lark-calendar 📄 md×15
│   │   ├── lark-contact 📄 md×4
│   │   ├── lark-doc 📄 md×16
│   │   ├── lark-drive 📄 md×61
│   │   ├── lark-event 📄 md×9
│   │   ├── lark-im 📄 md×61
│   │   ├── lark-mail 📝 md×31 + .html
│   │   ├── lark-markdown 📄 md×6
│   │   ├── lark-meeting 📄 md×30
│   │   ├── lark-minutes 📄 md×1
│   │   ├── lark-note 📄 md×1
│   │   ├── lark-okr 📄 md×26
│   │   ├── lark-openapi-explorer 📄 md×1
│   │   ├── lark-shared 📄 md×7
│   │   ├── lark-sheets 🔧 代码×9（py）：30 个文件
│   │   ├── lark-skill-maker 📄 md×1
│   │   ├── lark-slides 🔧 代码×7（py）：50 个文件
│   │   ├── lark-task 📄 md×19
│   │   ├── lark-vc 📄 md×1
│   │   ├── lark-vc-agent 📄 md×1
│   │   ├── lark-whiteboard 📄 md×31
│   │   ├── lark-wiki 📄 md×14
│   │   ├── lark-workflow-meeting-summary 📄 md×1
│   │   └── lark-workflow-standup-report 📄 md×1
│   ├── lieflat-charts 🔧 代码×4（js/mjs）：139 个文件
│   ├── lieflat-gongwen 🔧 代码×4（js/mjs/py）：54 个文件
│   ├── officecli/ [11：📄10 📝0 🔧1]
│   │   ├── morph-ppt 🔧 代码×29（py/sh）：111 个文件
│   │   ├── morph-ppt-3d 📄 md×1
│   │   ├── officecli 📄 md×1
│   │   ├── officecli-academic-paper 📄 md×1
│   │   ├── officecli-data-dashboard 📄 md×1
│   │   ├── officecli-docx 📄 md×1
│   │   ├── officecli-financial-model 📄 md×1
│   │   ├── officecli-pitch-deck 📄 md×1
│   │   ├── officecli-pptx 📄 md×1
│   │   ├── officecli-word-form 📄 md×1
│   │   └── officecli-xlsx 📄 md×1
│   ├── ppt-master 🔧 代码×257（js/py）：12967 个文件
│   └── writing-dna-skill 📝 md×20 + .json,.yaml,无扩展名
└── research/ [52：📄14 📝12 🔧26]
    ├── academic-humanizer 📝 md×3 + .png,.svg,无扩展名
    ├── lieflat-less-ai-tone 🔧 代码×5（py）：24 个文件
    ├── nature-skills/ [24：📄0 📝10 🔧14]
    │   ├── nature-academic-search 🔧 代码×16（py）：39 个文件
    │   ├── nature-citation 🔧 代码×1（py）：15 个文件
    │   ├── nature-data 📝 md×13 + .yaml
    │   ├── nature-downloader 🔧 代码×25（mjs/py）：38 个文件
    │   ├── nature-experiment-log 📝 md×9 + .yaml
    │   ├── nature-figure 🔧 代码×37（R/py）：127 个文件
    │   ├── nature-image2ppt 🔧 代码×37（py）：59 个文件
    │   ├── nature-literature-pipeline 📝 md×10 + .yaml
    │   ├── nature-paper-card 🔧 代码×2（py）：20 个文件
    │   ├── nature-paper-to-patent 🔧 代码×17（py）：61 个文件
    │   ├── nature-paper-trans 🔧 代码×1（py）：9 个文件
    │   ├── nature-paper-xray 📝 md×5 + .yaml
    │   ├── nature-paper2ppt 🔧 代码×1（py）：19 个文件
    │   ├── nature-paper2word 🔧 代码×1（py）：9 个文件
    │   ├── nature-polishing 📝 md×31 + .yaml
    │   ├── nature-proposal-writer 🔧 代码×1（py）：34 个文件
    │   ├── nature-reader 🔧 代码×1（py）：20 个文件
    │   ├── nature-ref-verifier 📝 md×4 + .yaml
    │   ├── nature-response 🔧 代码×1（py）：25 个文件
    │   ├── nature-reviewer 📝 md×13 + .yaml
    │   ├── nature-shared 🔧 代码×1（py）：20 个文件
    │   ├── nature-social-science 📝 md×12 + .yaml
    │   ├── nature-statistics 📝 md×9 + .yaml
    │   └── nature-writing 📝 md×70 + .tex,.yaml
    ├── nsfc/ [4：📄2 📝0 🔧2]
    │   ├── nsfc-figure 🔧 代码×3（py）：10 个文件
    │   ├── nsfc-literature 🔧 代码×2（py）：3 个文件
    │   ├── nsfc-policy 📄 md×1
    │   └── nsfc-write 📄 md×3
    ├── patent/ [9：📄0 📝1 🔧8]
    │   ├── patent-application 🔧 代码×16（py）：45 个文件
    │   ├── patent-chart 🔧 代码×4（py）：12 个文件
    │   ├── patent-disclosure 🔧 代码×48（go/js/py）：135 个文件
    │   ├── patent-docket 🔧 代码×7（py）：29 个文件
    │   ├── patent-exam-policy 📝 md×10 + .yaml
    │   ├── patent-map 🔧 代码×29（js/py）：43 个文件
    │   ├── patent-oa 🔧 代码×20（py）：40 个文件
    │   ├── patent-reader 🔧 代码×63（py）：94 个文件
    │   └── patent-search 🔧 代码×19（py）：27 个文件
    ├── supervisor-skills/ [12：📄11 📝0 🔧1]
    │   ├── benchmark-paper-template 📄 md×9
    │   ├── drawio-reconstruction 🔧 代码×5（py）：23 个文件
    │   ├── figure-designer 📄 md×6
    │   ├── idea-evaluator 📄 md×12
    │   ├── intro-drafter 📄 md×8
    │   ├── paper-polish 📄 md×4
    │   ├── paper-writer 📄 md×10
    │   ├── pre-submission-reviewer 📄 md×6
    │   ├── rebuttal-guidance 📄 md×7
    │   ├── supervisor-deep-research 📄 md×8
    │   ├── tech-paper-template 📄 md×5
    │   └── vibe-research-workflow 📄 md×6
    └── zotero-cli 📄 md×2
```

## 四、纯 md 技能清单（按分组）

### engineering/（2 个）

- `engineering/playground/matlab-performance-optimizer`（md×1）
- `engineering/playground/matlab-uihtml-app-builder`（md×1）

### office/（34 个）

- `office/lark/lark-approval`（md×17）
- `office/lark/lark-attendance`（md×1）
- `office/lark/lark-base`（md×27）
- `office/lark/lark-calendar`（md×15）
- `office/lark/lark-contact`（md×4）
- `office/lark/lark-doc`（md×16）
- `office/lark/lark-drive`（md×61）
- `office/lark/lark-event`（md×9）
- `office/lark/lark-im`（md×61）
- `office/lark/lark-markdown`（md×6）
- `office/lark/lark-meeting`（md×30）
- `office/lark/lark-minutes`（md×1）
- `office/lark/lark-note`（md×1）
- `office/lark/lark-okr`（md×26）
- `office/lark/lark-openapi-explorer`（md×1）
- `office/lark/lark-shared`（md×7）
- `office/lark/lark-skill-maker`（md×1）
- `office/lark/lark-task`（md×19）
- `office/lark/lark-vc`（md×1）
- `office/lark/lark-vc-agent`（md×1）
- `office/lark/lark-whiteboard`（md×31）
- `office/lark/lark-wiki`（md×14）
- `office/lark/lark-workflow-meeting-summary`（md×1）
- `office/lark/lark-workflow-standup-report`（md×1）
- `office/officecli/morph-ppt-3d`（md×1）
- `office/officecli/officecli`（md×1）
- `office/officecli/officecli-academic-paper`（md×1）
- `office/officecli/officecli-data-dashboard`（md×1）
- `office/officecli/officecli-docx`（md×1）
- `office/officecli/officecli-financial-model`（md×1）
- `office/officecli/officecli-pitch-deck`（md×1）
- `office/officecli/officecli-pptx`（md×1）
- `office/officecli/officecli-word-form`（md×1）
- `office/officecli/officecli-xlsx`（md×1）

### research/（14 个）

- `research/nsfc/nsfc-policy`（md×1）
- `research/nsfc/nsfc-write`（md×3）
- `research/supervisor-skills/benchmark-paper-template`（md×9）
- `research/supervisor-skills/figure-designer`（md×6）
- `research/supervisor-skills/idea-evaluator`（md×12）
- `research/supervisor-skills/intro-drafter`（md×8）
- `research/supervisor-skills/paper-polish`（md×4）
- `research/supervisor-skills/paper-writer`（md×10）
- `research/supervisor-skills/pre-submission-reviewer`（md×6）
- `research/supervisor-skills/rebuttal-guidance`（md×7）
- `research/supervisor-skills/supervisor-deep-research`（md×8）
- `research/supervisor-skills/tech-paper-template`（md×5）
- `research/supervisor-skills/vibe-research-workflow`（md×6）
- `research/zotero-cli`（md×2）
