# Lite YouTube for iOS (무료 자동 재갱신 지원)

광고 차단, 백그라운드 오디오 재생, 전체화면(`⛶`/`✕ 축소`), 한 손가락 좌우 슬라이드 영상 탐색을 지원하는 경량 iOS 앱입니다.

## 1단계: 무료 `.ipa` 빌드 (GitHub Actions)
1. GitHub에 새 저장소(Public 추천)를 만들고 이 폴더 전체를 푸시합니다.
2. GitHub 저장소의 **Actions** 탭에서 `Build Unsigned iOS IPA` 워크플로우가 자동 실행됩니다.
3. 약 2~3분 후 **Releases** 또는 **Artifacts**에서 `LiteYouTube-iOS.ipa`를 다운로드합니다.

## 2단계: 아이폰 설치 및 0원 자동 재갱신 (SideStore)
1. Windows PC에서 **SideStore**([sidestore.io](https://sidestore.io))를 최초 1회 아이폰에 설치합니다.
2. 아이폰에서 다운로드한 `LiteYouTube-iOS.ipa`를 SideStore로 열면 즉시 설치됩니다.
3. *(선택)* `source.json`의 `<YOUR_GITHUB_ID>/<YOUR_REPO>`를 본인 저장소로 수정해 SideStore 소스로 등록하면 추후 업데이트도 원클릭으로 가능합니다.
4. **7일 자동 재갱신 설정 (PC 불필요)**:
   - 아이폰 기본 **단축어(Shortcuts)** 앱 → **자동화** → **특정 시간(예: 매일 새벽 4시)** → **SideStore `Refresh All Apps`** 동작 추가.
   - 이제 PC를 켜지 않아도 아이폰이 Wi-Fi에 연결되어 있을 때 **365일 자동으로 재갱신**됩니다!
