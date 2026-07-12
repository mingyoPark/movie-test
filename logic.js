/*
 * logic.js — 영화 키오스크 순수 로직 (원본 Java 프로젝트 이식)
 *
 * 원본: MovieKiosk (Java Swing / Console) — 박민교 외, 한신대 객체지향 팀프로젝트
 * 가격·쿠폰·좌석 규칙을 그대로 옮겨, 화면(index.html)과 테스트(tests.html)가 공유한다.
 *
 * [원본 규칙]
 *  - 티켓: 어른 10,000원 / 청소년 6,000원   (BuyingTicket.java)
 *  - 쿠폰: 티켓쿠폰 5678 → -4,000 / 매점쿠폰 1234 → -3,000  (Coupon.java, Pay.java)
 *  - 매점: 사이즈업 +1,000 (팝콘/음료)   (Popcorn.java, Drink.java)
 *  - 상영관: 10 x 10 좌석 (A~J 행 x 1~10 열)   (Screen.java)
 */
(function (global) {
  "use strict";

  // --- 상영 영화 (Theater.createTheater) ------------------------------------
  const MOVIES = [
    { title: "서울의 봄", age: 12, genre: "드라마", date: "2023-11-22", director: "김성수" },
    { title: "노량: 죽음의 바다", age: 12, genre: "액션", date: "2023-12-20", director: "김한민" },
    { title: "위시", age: 0, genre: "애니메이션", date: "2024-01-03", director: "크리스 벅" },
    { title: "외계+인 2부", age: 12, genre: "기타", date: "2024-01-10", director: "최동훈" },
    { title: "인투더월드", age: 0, genre: "애니메이션", date: "2024-01-10", director: "벤자민 레너" },
    { title: "짱구는 못말려 더 무비", age: 0, genre: "애니메이션", date: "2023-12-22", director: "오네 히토시" },
    { title: "길 위에 김대중", age: 12, genre: "다큐멘터리", date: "2024-01-10", director: "민환기" },
    { title: "시민덕희", age: 15, genre: "드라마", date: "2024-01-19", director: "박영주" },
    { title: "콜 미 바이 유어 네임", age: 18, genre: "드라마", date: "2024-01-17", director: "루카 구아다니노" },
    { title: "작은 아씨들", age: 0, genre: "드라마", date: "2024-01-17", director: "그레타 거윅" },
    { title: "웡카", age: 0, genre: "판타지", date: "2024-01-31", director: "폴 킹" },
  ];

  // 상영 시간표 (원본: 9:45 시작 + 3시간 간격)
  const SHOWTIMES = ["09:45", "12:45", "15:45", "18:45", "21:45"];

  // --- 매점 메뉴 (Store.menuListAdd) ----------------------------------------
  const STORE = {
    콤보: [
      { name: "밍구리콤보", price: 10000 },
      { name: "나정이콤보", price: 12000 },
      { name: "올챙이콤보", price: 14000 },
      { name: "김수빙수콤보", price: 16000 },
    ],
    팝콘: [
      { name: "달달구리팝콘", price: 4000, sizeable: true },
      { name: "고소구리팝콘", price: 4500, sizeable: true },
      { name: "바질어니언스팝콘", price: 5000, sizeable: true },
      { name: "더블치즈팝콘", price: 5000, sizeable: true },
      { name: "단짠반반팝콘", price: 5000, sizeable: true },
    ],
    음료: [
      { name: "콜라", price: 2500, sizeable: true },
      { name: "스프라이트", price: 2500, sizeable: true },
      { name: "제로콜라", price: 2500, sizeable: true },
      { name: "제로스프라이트", price: 2500, sizeable: true },
    ],
    스낵: [
      { name: "나쵸", price: 3000 },
      { name: "핫도그", price: 3000 },
      { name: "구운오징어", price: 3000 },
      { name: "포레이토", price: 3000 },
    ],
  };

  const TICKET_PRICE = { adult: 10000, child: 6000 };
  const SIZE_UP = 1000; // 사이즈업 추가금
  const COUPONS = {
    ticket: { code: "5678", discount: 4000 }, // 티켓 쿠폰
    store: { code: "1234", discount: 3000 },  // 매점 쿠폰
  };
  const ROWS = 10, COLS = 10; // 상영관 좌석

  // --- 순수 계산 함수 --------------------------------------------------------

  /** 티켓 금액 = 어른*10000 + 청소년*6000 */
  function ticketTotal(adult, child) {
    return adult * TICKET_PRICE.adult + child * TICKET_PRICE.child;
  }

  /** 장바구니 1개 항목 금액 = (기본가 + 사이즈업여부*1000) * 수량 */
  function itemPrice(item) {
    const unit = item.price + (item.sizeUp ? SIZE_UP : 0);
    return unit * item.qty;
  }

  /** 장바구니 총액 */
  function cartTotal(items) {
    return items.reduce((sum, it) => sum + itemPrice(it), 0);
  }

  /**
   * 쿠폰 적용. type: 'ticket' | 'store'
   * 코드가 맞으면 할인 적용(최소 0원), 틀리면 {ok:false}
   */
  function applyCoupon(type, code, amount) {
    const c = COUPONS[type];
    if (!c || String(code).trim() !== c.code) {
      return { ok: false, amount: amount, discount: 0, reason: "쿠폰 번호가 존재하지 않습니다." };
    }
    const discounted = Math.max(0, amount - c.discount);
    return { ok: true, amount: discounted, discount: c.discount };
  }

  /** 좌석 라벨: (1,1) -> "A1", (10,10) -> "J10" */
  function seatLabel(row, col) {
    return String.fromCharCode(64 + row) + col;
  }

  /** 예매번호 4자리 생성 (원본은 랜덤). seed를 주면 결정적으로 생성(테스트용). */
  function makeBookingNo(seed) {
    if (seed != null) return String(1000 + (seed % 9000));
    return String(Math.floor(1000 + Math.random() * 9000));
  }

  // 공개 API
  global.MK = {
    MOVIES, SHOWTIMES, STORE, TICKET_PRICE, SIZE_UP, COUPONS, ROWS, COLS,
    ticketTotal, itemPrice, cartTotal, applyCoupon, seatLabel, makeBookingNo,
  };
})(typeof window !== "undefined" ? window : globalThis);
