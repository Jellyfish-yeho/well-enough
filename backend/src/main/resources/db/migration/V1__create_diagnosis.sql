-- 진단 1건 = 설문 응답 원본 + 서버가 계산한 판정 결과.
-- 갱신할 때마다 새 행을 만들고 이전 행은 고치지 않는다.
-- 시간(분) 값이 NULL인 경우:
--   일수가 0이면 시간 문항을 묻지 않았다는 뜻이다.
--   일수가 1 이상이면 "모르겠다"를 골랐다는 뜻이다. (앉아 있던 시간은 일수 없이 NULL = 모르겠다)
create table diagnosis (
    id                   uuid        primary key default gen_random_uuid(),
    anonymous_id         uuid        not null,
    created_at           timestamptz not null default now(),

    vigorous_days        smallint    not null check (vigorous_days between 0 and 7),
    vigorous_minutes     smallint             check (vigorous_minutes between 0 and 1440),
    moderate_days        smallint    not null check (moderate_days between 0 and 7),
    moderate_minutes     smallint             check (moderate_minutes between 0 and 1440),
    walking_days         smallint    not null check (walking_days between 0 and 7),
    walking_minutes      smallint             check (walking_minutes between 0 and 1440),
    sitting_minutes      smallint             check (sitting_minutes between 0 and 1440),
    strength_days        smallint    not null check (strength_days between 0 and 7),

    aerobic_verdict      varchar(20) not null
        check (aerobic_verdict in ('UNDER', 'MET', 'PLUS', 'NOT_JUDGEABLE')),
    not_judgeable_reason varchar(30)
        check (not_judgeable_reason in ('UNKNOWN_TIME', 'DAILY_TOTAL_EXCEEDED')),
    converted_minutes    integer              check (converted_minutes >= 0),

    constraint diagnosis_no_minutes_without_days check (
        (vigorous_days > 0 or vigorous_minutes is null)
        and (moderate_days > 0 or moderate_minutes is null)
        and (walking_days > 0 or walking_minutes is null)
    ),
    -- 판정 불가이면 이유가 있고 환산 시간이 없다. 판정했으면 그 반대다.
    constraint diagnosis_verdict_consistent check (
        (aerobic_verdict = 'NOT_JUDGEABLE')
            = (not_judgeable_reason is not null and converted_minutes is null)
        and (not_judgeable_reason is null) = (converted_minutes is not null)
    )
);

comment on table diagnosis is '진단 결과. 설문 응답과 WHO 기준 판정을 함께 저장한다';
comment on column diagnosis.anonymous_id is '브라우저 익명 ID. 개인정보 처리방침에 수집 항목으로 기재한다';
comment on column diagnosis.converted_minutes is '중간정도 강도로 환산한 주간 유산소 시간(분). 판정 불가이면 NULL';

-- 내 최근 진단 조회
create index diagnosis_anonymous_id_created_at_idx on diagnosis (anonymous_id, created_at desc);
-- 최근 4주 통계 집계
create index diagnosis_created_at_idx on diagnosis (created_at);
