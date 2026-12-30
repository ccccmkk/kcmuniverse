# 크레 키우기

사진 속 크레스티드 게코를 그대로 옮긴 3D 육성 게임. 브라우저만 있으면 되고 빌드 과정은 없다.

## 실행

```
python3 -m http.server
```

## 파일

| 파일 | 하는 일 |
|---|---|
| `gecko.js` | 메시, 뼈대 28개, 발 IK, 척추와 꼬리, 혀, 눈 |
| `brain.js` | 걷기, 점프, 벽타기, 눈 핥기, 사냥, 먹기 같은 행동 |
| `world.js` | 사육장과 걸을 수 있는 면 |
| `main.js` | 조명, 카메라, 돌보기, 저장, 3D 도트 모드 |
| `gecko.bin`, `gecko.json`, `*.webp` | 미리 조형하고 구운 몸과 피부 |

몸과 피부는 [kcmuniverse](https://github.com/ccccmkk/kcmuniverse)의 `tools/gecko_sculpt.py`가 만든다.

## 비율 근거

- 머리, 눈, 귀, 앞팔, 정강이: Bauer 외(2012)가 잰 자매종 *Correlophus belepensis*의 비율. 크레 본종의 같은 수치는 찾지 못했다
- 꼬리: 같은 논문의 Correlophus 속 기재(몸길이의 80~92%)
- 행동: 낮에는 거의 쉬고, 이동은 모서리를 타고 걷는다. 점프는 겁먹거나 사냥할 때 정도
- 점프 자세: Scientific Reports 11:23043 (2021)

three.js r180 (MIT), 글꼴 Galmuri11 (SIL OFL 1.1)
