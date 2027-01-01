\set ON_ERROR_STOP on
create schema t; grant usage on schema t to public;
create or replace function t.fails(q text, label text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'ok   refused: % (%)', label, sqlerrm; return; end;
  raise exception 'FAILED, was allowed: %', label;
end $$;
create or replace function t.eq(a text, b text, label text) returns void language plpgsql as $$
begin if a is distinct from b then raise exception 'FAILED %: got %, wanted %', label,a,b; end if; raise notice 'ok   %', label; end $$;
insert into questions select 'Q'||w||'-'||i,'wedge '||w,(w-1)*8+i,'made up',i=8,true from generate_series(1,8) w,generate_series(1,8) i;
insert into auth.users(id,email) select ('00000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,'p'||i||'@example.com' from generate_series(0,13) i;
insert into admins values ('00000000-0000-0000-0000-000000000000');
insert into enrolments(user_id) select id from auth.users where id not in ('00000000-0000-0000-0000-000000000000','00000000-0000-0000-0000-000000000013');
insert into registrations(full_name,email,age_group,country,consent_at,consent_text) values('T','t@example.com','45 to 54','Australia',now(),'x');
-- visitor
set role anon;
select t.fails('select * from registrations','visitor reads sign-ups');
select t.fails('insert into registrations(full_name,email,age_group,country,consent_at,consent_text) values(''a'',''a'',''a'',''a'',now(),''a'')','visitor writes to the table directly');
select t.fails('select * from questions','visitor reads the 64');
select t.fails('select * from sponsor_totals()','visitor runs totals');
reset role;
-- unpaid
set role authenticated; set request.uid='00000000-0000-0000-0000-000000000013';
insert into consents(purpose,wording) values('store_answers','x');
select t.fails('insert into surveys(stage) values(''before'')','unpaid person starts the 64');
select t.eq((select count(*)::text from questions),'0','unpaid person sees no statements');
select t.fails('insert into enrolments(user_id) values(''00000000-0000-0000-0000-000000000013'')','person gives themselves a paid place');
-- carer 1
set request.uid='00000000-0000-0000-0000-000000000001';
select t.fails('insert into surveys(stage) values(''before'')','survey before agreeing to storage');
insert into consents(purpose,wording) values('store_answers','x');
insert into surveys(stage) values('before');
select t.fails('select submit_survey(''before'')','submit with nothing answered');
insert into answers select (select id from surveys),id,1 from questions where not may_not_apply;
select t.fails('insert into answers select (select id from surveys),''Q1-8'',5','answer outside 1 to 3');
insert into answers select (select id from surveys),id,null from questions where may_not_apply;
select t.fails('update answers set value=null where question_id=''Q1-1''','skip a statement that applies to all');
select submit_survey('before');
select t.fails('select * from wedge_percentages','carer reads a percentage');
select t.eq((select count(*)::text from answers),'64','carer reads their own answers, to draw their Wheel');
update answers set value=3;
select t.eq((select count(*)::text from answers where value=3),'0','finished survey cannot be changed');
select t.fails('insert into feedback(stage,share_permission,share_wording) values(''halfway'',''first_name'',''x'')','sharing permission at halfway');
insert into feedback(stage,helped_most) values('halfway','x');
select t.eq((select share_permission from feedback),'no','sharing defaults to no');
select t.fails('update feedback set helped_most=''y''','feedback edited after sending');
select t.eq((select count(*)::text from enrolments),'1','carer sees only their own place');
select t.fails('select * from sponsor_totals()','carer runs totals');
-- carer 2 cannot see carer 1
set request.uid='00000000-0000-0000-0000-000000000002';
select t.eq((select count(*)::text from answers),'0','another carer cannot see answers');
select t.eq((select count(*)::text from feedback),'0','another carer cannot see feedback');
reset role;
-- carers 1..12: fill in before(1) and after(2); all consent storage; 1..9 consent totals
insert into consents(user_id,purpose,wording) select user_id,'store_answers','x' from enrolments where user_id not in (select user_id from consents);
insert into consents(user_id,purpose,wording) select user_id,'sponsor_totals','x' from enrolments order by user_id limit 9;
insert into surveys(user_id,stage,submitted_at) select user_id,'before',now() from enrolments where user_id<>'00000000-0000-0000-0000-000000000001';
insert into surveys(user_id,stage,submitted_at) select user_id,'after',now() from enrolments;
insert into answers select s.id,q.id,case s.stage when 'before' then 1 else 2 end from surveys s,questions q on conflict do nothing;
set role authenticated; set request.uid='00000000-0000-0000-0000-000000000000';
select t.eq((select count(*)::text from sponsor_totals()),'0','9 agreed: no totals shown');
select t.eq((select count(*)::text from answers),'0','admin cannot read individual answers');
select t.eq((select count(*)::text from registrations),'1','admin reads sign-ups');
select t.fails('select * from wedge_percentages','admin reads one person''s percentages');
reset role;
insert into consents(user_id,purpose,wording) values('00000000-0000-0000-0000-000000000010','sponsor_totals','x');
set role authenticated;
select t.eq((select string_agg(distinct carers||':'||before_pct||'>'||after_pct,',') from sponsor_totals()),'10:0>50','10 agreed: totals 0% to 50%, the 2 who did not agree left out');
set request.uid='00000000-0000-0000-0000-000000000010';
update consents set withdrawn_at=now() where purpose='sponsor_totals';
set request.uid='00000000-0000-0000-0000-000000000000';
select t.eq((select count(*)::text from sponsor_totals()),'0','one withdraws: totals disappear');
reset role;
delete from auth.users where id='00000000-0000-0000-0000-000000000001';
select t.eq((select count(*)::text from feedback)||(select count(*)::text from surveys where user_id='00000000-0000-0000-0000-000000000001'),'00','deleting a person deletes their answers and feedback');

-- payments, as the server
\set u '\'00000000-0000-0000-0000-000000000013\''
set role authenticated;
select t.fails('select record_payment(auth.uid(),''a'',null,''aud'',0,null)','signed-in person records a payment');
select t.fails('select user_id_for_email(''p2@example.com'')','signed-in person looks up an email');
set role service_role;
select t.eq(user_id_for_email('P13@example.com')::text,:u,'email found whatever the capitals');
select record_payment(:u,'cs_1','pi_1','aud',14900,null);
select record_payment(:u,'cs_1','pi_1','aud',14900,null);
reset role;
select t.eq((select count(*)::text from payments),'1','same payment sent twice is recorded once');
select t.eq((select (revoked_at is null)::text from enrolments where user_id=:u),'true','payment gives a place');
set role service_role; select record_payment(:u,'cs_2','pi_2','aud',14900,null); select record_refund('pi_2'); reset role;
select t.eq((select (revoked_at is null)::text from enrolments where user_id=:u),'true','paid twice, one refunded: place kept');
set role service_role; select record_refund('pi_1'); select record_payment(:u,'cs_1','pi_1','aud',14900,null); reset role;
select t.eq((select (revoked_at is null)::text from enrolments where user_id=:u),'false','full refund ends the place, a late repeat does not restore it');
set role authenticated; set request.uid=:u;
select t.eq((select count(*)::text from questions),'0','refunded person loses access');
select t.eq((select count(*)::text from payments),'2','person sees their own payments');
set request.uid='00000000-0000-0000-0000-000000000002';
select t.eq((select count(*)::text from payments),'0','and nobody else''s');
reset role; set role service_role;
select t.eq(record_refund('pi_unknown')::text,'false','unknown refund reported');
select record_payment(:u,'cs_3',null,'usd',0,'promo_1'); reset role;
select t.eq((select (revoked_at is null)::text from enrolments where user_id=:u),'true','sponsored place, nothing to pay');
