/* Radio trainer: Phoenix Approach and Prescott Tower. Pure rules live in `R` so they can be tested on their own. */
(function (root) {
  'use strict';
  const LT = typeof module === 'object' && module.exports ? require('./tools.js') : root.LessonTools;
  const { shell, esc, verdict, shuffle } = LT.h;
  const R = {}, pick = a => a[Math.floor(Math.random() * a.length)];
  const D = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'niner'];
  const PH = 'alfa bravo charlie delta echo foxtrot golf hotel india juliett kilo lima mike november oscar papa quebec romeo sierra tango uniform victor whiskey xray yankee zulu'.split(' ');
  const cap = s => s[0].toUpperCase() + s.slice(1);
  R.say = s => String(s).toLowerCase().split('').map(c => /\d/.test(c) ? D[+c] : c === '.' ? 'point' : PH[c.charCodeAt(0) - 97] ? cap(PH[c.charCodeAt(0) - 97]).replace('Xray', 'X-ray') : '').join(' ').trim();
  R.alt = n => { const t = Math.floor(n / 1000), h = (n % 1000) / 100; return (t ? R.say(t) + ' thousand' : '') + (h ? ' ' + D[h] + ' hundred' : ''); };

  /* Turn spoken or typed words into plain characters, so "two one left" and "21L" compare as equal. */
  const WORD = { oh: '0', o: 'o', ten: '10', eleven: '11', twelve: '12', twenty: '20', thirty: '30', tree: '3', fife: '5', nine: '9', alpha: 'a', juliet: 'j', whisky: 'w', 'x-ray': 'x', l: 'left', hundred: 'hundred', drake: 'drk', drk: 'drk', info: 'information', helo: 'helicopter', copter: 'helicopter', gps: 'rnav' };
  D.forEach((d, i) => { WORD[d] = String(i); }); PH.forEach((p, i) => { WORD[p] = String.fromCharCode(97 + i); });
  const SOUND = { for: '4', to: '2', too: '2', ate: '8', won: '1' };
  R.norm = function (s, loose) {
    let t = String(s).toLowerCase().replace(/(\d),(\d{3})/g, '$1$2').replace(/x[\s-]ray/g, 'xray').replace(/(\d+)\s*l\b/g, '$1 left').replace(/\bi[\s.]*l[\s.]*s\b/g, 'ils').replace(/\br[\s-]?nav\b|\bare nav\b/g, 'rnav').replace(/\bv[\s.]*o[\s.]*r\b/g, 'vor').replace(/\bv[\s.]*f[\s.]*r\b/g, 'vfr').replace(/(\d)\.(\d)/g, '$1$2').replace(/[^a-z0-9\s-]/g, ' ').replace(/-/g, ' ').split(/\s+/).filter(Boolean);
    t = t.map(w => loose && SOUND[w] ? SOUND[w] : WORD[w] !== undefined ? WORD[w] : w).filter(w => w !== 'point' && w !== 'decimal');
    const o = [];
    for (let i = 0; i < t.length; i++) {
      let j = i, n = '';
      while (/^\d+$/.test(t[j] || '')) n += t[j++];
      if (n && t[j] === 'thousand') {
        let v = +n * 1000, k = j + 1, h = '';
        while (/^\d+$/.test(t[k] || '')) h += t[k++];
        if (h && t[k] === 'hundred') { v += +h * 100; j = k; }
        o.push(String(v)); i = j;
      } else if (n && t[j] === 'hundred') { o.push(String(+n * 100)); i = j; }
      else o.push(t[i]);
    }
    return o.join('');
  };
  R.has = (s, any) => [R.norm(s), R.norm(s, true)].some(f => any.some(a => f.includes(R.norm(a))));
  R.check = (step, s) => step.need.map(n => ({ label: n[0], ok: n[1].every(any => R.has(s, any)) }));

  /* ---------- the calls ---------- */
  const SRC = { rb: 'AIM 4-4-7', call: 'AIM 4-2-3', prac: 'AIM 4-3-22', rep: 'AIM 5-3-3', ac: 'JO 7110.65 5-9-4', ctr: 'AIM 5-3-1' };
  R.sign = function (raw) {
    let c = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^N(?=\d)/, '');
    if (!/^\d[A-Z0-9]{2,4}$/.test(c)) c = '744RB';
    const s = c.slice(-3);
    return { full: c, short: s, F: 'Helicopter ' + R.say(c), S: 'Helicopter ' + R.say(s) };
  };
  const A = { who: 'Phoenix Approach, 133.575' }, T = { who: 'Prescott Tower, 125.3' };
  const PA = ['Who you are calling', [['phoenix approach']]], PT = ['Who you are calling', [['prescott tower']]];
  R.make = function (mode, raw) {
    const c = R.sign(raw), F = ['Full call sign', [[c.full]]], S = ['Call sign', [[c.short]]];
    const L = pick('BCDEFGHKMPQRSTWXYZ'.split('')), info = ['ATIS letter', [['information ' + R.say(L), 'with ' + R.say(L), 'have ' + R.say(L)]]];
    const sq = pick(['4271', '4356', '5213', '4617', '5342']), al = pick(['30.05', '30.12', '29.98', '30.21']), alS = R.say(al.replace('.', ''));
    const L21 = ['Runway 21 Left', [['21 left']]], R12 = ['Runway 12', [['12']]];
    const step = (st, sit, atc, need, model, why, src) => Object.assign({ sit, atc, need, model, why, src }, st);
    const hand = (sit, why) => step(A, sit, c.S + ', contact Prescott Tower ' + R.say('125.3') + '.', [['Frequency 125.3', [['125.3']]], S], R.cap2('125.3') + ', ' + c.S + '.', why || 'Read back the frequency and your call sign, then switch. If nobody answers on the new one, come back and ask.', SRC.call);
    const land = (words, need, lo) => step(T, 'Tower answers.', c.S + ', Prescott Tower, wind ' + R.say(pick(['210', '190', '230'])) + ' at ' + pick(['six', 'eight', 'one zero']) + ', runway ' + words + ', ' + (lo ? 'cleared low approach.' : 'cleared to land.'), [need, lo ? ['Cleared low approach', [['low approach']]] : ['Cleared to land', [['cleared to land', 'clear to land']]], S], 'Runway ' + words + ', ' + (lo ? 'cleared low approach' : 'cleared to land') + ', ' + c.S + '.', 'The runway belongs in the readback of a landing clearance, with the left or right. Prescott has a 21 Left and a 21 Right.', SRC.rb);
    if (mode === 'rnav') {
      const d = pick(['22', '25', '28']), h = pick(['200', '210', '220']), n = pick(['four', 'five', 'six']), up = pick([6000, 6500, 7000]);
      return [
        step(A, 'You are VFR at 9,500 feet, ' + d + ' miles northeast of Prescott, with ATIS information ' + cap(R.say(L)) + '. You want the practice RNAV approach to runway 21 Left. Make the first call.', '', [PA, F, ['Position: ' + d + ' miles northeast', [[d], ['northeast', 'north east']]], ['Altitude 9,500', [['9500']]], info, ['The word "practice"', [['practice']]], ['RNAV 21 Left', [['rnav'], ['21 left']]]],
          'Phoenix Approach, ' + c.F + ', ' + R.say(d) + ' miles northeast of Prescott, ' + R.alt(9500) + ', information ' + R.say(L) + ', request practice RNAV runway two one left.', 'Who, who, where, what. Say "practice" when you are not on an IFR flight plan.', SRC.call + '; ' + SRC.prac),
        step(A, 'Approach answers. You want a low approach, then the published missed approach.', c.F + ', Phoenix Approach, squawk ' + R.say(sq) + '. How will this approach terminate?', [['Squawk ' + sq, [[sq]]], ['Low approach', [['low approach']]], ['Ask for the published missed', [['missed']]], S], 'Squawk ' + R.say(sq) + ', low approach, request the published missed, ' + c.S + '.', 'A VFR aircraft isn\'t automatically cleared for the missed approach. You have to ask for it and be approved. Reading back the squawk is good practice.', SRC.prac),
        step(A, 'Approach has you on radar.', c.S + ', radar contact, ' + R.say(d) + ' miles northeast of Prescott, Prescott altimeter ' + alS + '. Published missed approach approved. Maintain VFR, fly heading ' + R.say(h) + '.', [['Maintain VFR', [['vfr']]], ['Heading ' + h, [[h]]], S], 'Maintain VFR, heading ' + R.say(h) + ', ' + c.S + '.', 'Read back every heading. "Maintain VFR" means the clouds and the traffic are still your job, and if the heading would put you in cloud, say so.', SRC.rb + '; ' + SRC.prac),
        step(A, 'Here comes the approach clearance.', c.S + ', ' + n + ' miles from PEVYU, cleared direct PEVYU, cross PEVYU at or above ' + R.alt(9100) + ', cleared RNAV runway two one left approach.', [['Direct PEVYU', [['pevyu', 'peview', 'pev you', 'pev u', 'pevu', 'pev yu']]], ['At or above 9,100', [['9100']]], ['Cleared RNAV 21 Left', [['clear'], ['21 left']]], S], 'Direct PEVYU, cross PEVYU at or above ' + R.alt(9100) + ', cleared RNAV runway two one left approach, ' + c.S + '.', 'Normally you don\'t read back altitudes printed on the chart, but you do when the controller says one, as here.', SRC.rb + '; ' + SRC.ac),
        hand('You are approaching HUMTY, the final approach fix.'),
        step(T, 'You switched to Tower. You are at HUMTY inbound, and you want the low approach. Check in.', '', [PT, F, ['Which approach: RNAV 21 Left', [['rnav'], ['21 left']]], ['Where: HUMTY', [['humty', 'humpty', 'hum tee']]], ['Low approach', [['low approach']]]], 'Prescott Tower, ' + c.F + ', RNAV runway two one left, HUMTY inbound, low approach.', 'It is a new controller, so use the full call sign again.', SRC.call),
        land('two one left', L21, true),
        step(T, 'You are climbing out on the missed approach.', c.S + ', contact Phoenix Approach ' + R.say('133.575') + '.', [['Frequency 133.575', [['133.575']]], S], R.cap2('133.575') + ', ' + c.S + '.', 'Fly first. Power, pitch and heading come before the radio.', SRC.call),
        step(A, 'You are on the missed approach, leaving ' + LT.h.comma(up) + ' and climbing to 9,100. You want the VOR approach to runway 12 next. Check in.', '', [PA, F, ['Missed approach', [['missed']]], ['Leaving ' + LT.h.comma(up), [[String(up)]]], ['Climbing to 9,100', [['9100']]], ['What you want next', [['vor'], ['12']]]], 'Phoenix Approach, ' + c.F + ', missed approach, leaving ' + R.alt(up) + ', climbing ' + R.alt(9100) + ', request practice VOR runway one two.', 'Report a missed approach without being asked, and say what you want to do next.', SRC.rep + '; ' + SRC.ctr)
      ];
    }
    if (mode === 'ils') {
      const v = pick([['one two zero', '120', 'right', '180'], ['three zero zero', '300', 'left', '240']]), up = pick([6000, 6500, 7000]);
      return [
        step(A, 'You are on an IFR flight plan, level at 11,000 feet, with ATIS information ' + cap(R.say(L)) + '. Center just handed you to Phoenix Approach. Check in.', '', [PA, F, ['Level 11,000', [['11000']]], info], 'Phoenix Approach, ' + c.F + ', level ' + R.alt(11000) + ', information ' + R.say(L) + '.', 'On a handoff they already have your flight plan. Keep it short: who, who, altitude, ATIS.', SRC.ctr),
        step(A, 'Approach answers.', c.F + ', Phoenix Approach, Prescott altimeter ' + alS + '. Descend and maintain ' + R.alt(9500) + '. Expect vectors I L S runway two one left.', [['Descend to 9,500', [['9500']]], S], 'Leaving ' + R.alt(11000) + ', descending ' + R.alt(9500) + ', ' + c.S + '.', 'Read back the altitude. Saying what you are leaving also makes the "leaving an altitude" report. "Expect" is not a clearance, so you don\'t have to read it back.', SRC.rb + '; ' + SRC.rep),
        step(A, 'A vector.', c.S + ', turn ' + (v[2] === 'right' ? 'left' : 'right') + ' heading ' + v[0] + ', vectors I L S runway two one left final approach course.', [['Heading ' + v[1], [[v[1]]]], S], cap(v[2] === 'right' ? 'left' : 'right') + ' heading ' + v[0] + ', ' + c.S + '.', 'Include the direction of the turn. It catches mix-ups.', SRC.rb),
        step(A, 'The big one. It comes in four parts: position, turn, altitude, clearance.', c.S + ', six miles from HUMTY, turn ' + v[2] + ' heading ' + R.say(v[3]) + ', maintain ' + R.alt(9500) + ' until established on the localizer, cleared I L S runway two one left approach.', [['Heading ' + v[3], [[v[3]]]], ['9,500 until established', [['9500'], ['established']]], ['Cleared ILS 21 Left', [['clear'], ['ils'], ['21 left']]], S], cap(v[2]) + ' heading ' + R.say(v[3]) + ', ' + R.alt(9500) + ' until established, cleared I L S runway two one left approach, ' + c.S + '.', 'Pilots remember it as PTAC. Write down the heading and altitude, and read them back in the order you got them. Hold 9,500 until the localizer is alive and centered.', SRC.rb + '; ' + SRC.ac),
        hand('You are established on the localizer.'),
        step(T, 'You switched to Tower. You are on the ILS, at HUMTY inbound, planning a full stop. Check in.', '', [PT, F, ['Which approach: ILS 21 Left', [['ils'], ['21 left']]], ['Where: HUMTY', [['humty', 'humpty', 'hum tee']]]], 'Prescott Tower, ' + c.F + ', ILS runway two one left, HUMTY inbound, full stop.', 'New controller, full call sign. "Full stop" is optional when you are on an IFR plan, but it helps.', SRC.call),
        land('two one left', L21, false),
        step(T, 'At decision altitude you see nothing but gray. You add power and climb. Once you are climbing under control, tell Tower.', '', [S, ['Missed approach', [['missed']]]], 'Prescott Tower, ' + c.S + ', missed approach.', 'This is a required report. Aviate, navigate, then communicate.', SRC.rep),
        step(T, 'Tower answers.', c.S + ', roger, fly the published missed approach, contact Phoenix Approach ' + R.say('133.575') + '.', [['Published missed', [['missed']]], ['Frequency 133.575', [['133.575']]], S], 'Published missed, ' + R.say('133.575') + ', ' + c.S + '.', 'If you haven\'t briefed the missed approach before now, it is too late to read it. Brief it early.', SRC.call),
        step(A, 'You are leaving ' + LT.h.comma(up) + ', climbing to 9,000, and you want to try the ILS again. Check in.', '', [PA, F, ['Missed approach', [['missed']]], ['Leaving ' + LT.h.comma(up), [[String(up)]]], ['Climbing to 9,000', [['9000']]], ['What you want next', [['another ils', 'ils']]]], 'Phoenix Approach, ' + c.F + ', missed approach, leaving ' + R.alt(up) + ', climbing ' + R.alt(9000) + ', request another ILS runway two one left.', 'Say what you want: another try, a different approach, a hold, or your alternate.', SRC.rep + '; ' + SRC.ctr)
      ];
    }
    if (mode === 'vor') {
      const d = pick(['15', '18', '20']);
      return [
        step(A, 'You are VFR at 9,500 feet, ' + d + ' miles west of Prescott, with ATIS information ' + cap(R.say(L)) + '. You want the practice VOR approach to runway 12. Make the first call.', '', [PA, F, ['Position: ' + d + ' miles west', [[d], ['west']]], ['Altitude 9,500', [['9500']]], info, ['The word "practice"', [['practice']]], ['VOR 12', [['vor'], ['12']]]], 'Phoenix Approach, ' + c.F + ', ' + R.say(d) + ' miles west of Prescott, ' + R.alt(9500) + ', information ' + R.say(L) + ', request practice VOR runway one two.', 'Who, who, where, what.', SRC.call + '; ' + SRC.prac),
        step(A, 'Approach answers. You are planning a full-stop landing.', c.F + ', Phoenix Approach, squawk ' + R.say(sq) + '. How will this approach terminate?', [['Squawk ' + sq, [[sq]]], ['Full stop', [['full stop']]], S], 'Squawk ' + R.say(sq) + ', full stop, ' + c.S + '.', 'Tell them how each practice approach ends: full stop, touch-and-go, low approach or missed.', SRC.prac),
        step(A, 'Approach has you on radar.', c.S + ', radar contact, ' + R.say(d) + ' miles west of Prescott, Prescott altimeter ' + alS + '. Maintain VFR, cleared direct Drake V O R.', [['Maintain VFR', [['vfr']]], ['Direct Drake', [['drake']]], S], 'Maintain VFR, direct Drake, ' + c.S + '.', 'Drake (DRK) is the VOR northwest of the airport. It is both the start of this approach and the final approach fix.', SRC.rb),
        step(A, 'The approach clearance.', c.S + ', cross Drake at or above ' + R.alt(9000) + ', cleared V O R runway one two approach. Report procedure turn inbound.', [['Drake at or above 9,000', [['drake'], ['9000']]], ['Cleared VOR 12', [['clear'], ['vor'], ['12']]], ['Report procedure turn inbound', [['procedure turn']]], S], 'Cross Drake at or above ' + R.alt(9000) + ', cleared VOR runway one two approach, report procedure turn inbound, ' + c.S + '.', 'Write down any report they ask for. It is easy to forget while you are flying the turn.', SRC.rb),
        step(A, 'You have finished the procedure turn and you are inbound to Drake. What do you say?', '', [S, ['Procedure turn inbound', [['procedure turn'], ['inbound']]]], c.S + ', procedure turn inbound.', 'They asked for it, so call it.', SRC.call),
        hand('Approach answers.'),
        step(T, 'You switched to Tower. You are at Drake inbound, planning a full stop. Check in.', '', [PT, F, ['Which approach: VOR 12', [['vor'], ['12']]], ['Where: Drake', [['drake']]], ['Full stop', [['full stop']]]], 'Prescott Tower, ' + c.F + ', VOR runway one two, Drake inbound, full stop.', 'New controller, full call sign.', SRC.call),
        land('one two', R12, false)
      ];
    }
    const h = pick(['160', '250', '330', '070']), a = pick([8500, 9500, 10500]), z = c.short.slice(0, 2) + (c.short[2] === 'D' ? 'P' : 'D');
    return shuffle([
      step(A, '', c.S + ', turn right heading ' + R.say(h) + '.', [['Heading ' + h, [[h]]], S], 'Right heading ' + R.say(h) + ', ' + c.S + '.', 'Heading and call sign.', SRC.rb),
      step(A, 'You are IFR.', c.S + ', climb and maintain ' + R.alt(a) + '.', [['Altitude ' + LT.h.comma(a), [[String(a)]]], S], 'Climb and maintain ' + R.alt(a) + ', ' + c.S + '.', 'Altitude and call sign.', SRC.rb),
      step(A, 'You look and don\'t see anyone.', c.S + ', traffic, two o\'clock, three miles, southbound, a Cessna, altitude indicates eight thousand.', [['Looking, or negative contact', [['looking', 'negative contact', 'not in sight']]], S], 'Looking for traffic, ' + c.S + '.', 'Say "traffic in sight" only when you really see it. "Negative contact" also works.', 'AIM 4-1-15'),
      step(A, 'You are at 90 knots and can\'t go that fast.', c.S + ', maintain one three zero knots or greater until HUMTY.', [['Unable', [['unable']]], S], 'Unable, ' + c.S + ', we can give you niner zero knots.', 'Never accept something the helicopter or you can\'t do. Say "unable", then what you can do.', 'AIM 4-4-1; AIM 4-4-7'),
      step(A, 'The radio crackles and you miss the number.', c.S + ', turn left heading, two, kssshhh.', [['Say again', [['say again']]], S], 'Say again heading, ' + c.S + '.', 'Never guess a number. Asking costs three seconds.', 'AIM 4-2-1'),
      step(A, '', 'Helicopter ' + R.say(z) + ', turn left heading ' + R.say('180') + '.', [], '(Say nothing.) The call was for Helicopter ' + R.say(z) + ', not you.', 'Similar call signs are a real trap. If you aren\'t sure, ask: "Verify that heading was for ' + c.S + '?"', 'AIM 4-2-4'),
      step(A, 'You asked for a practice approach.', c.S + ', maintain VFR, practice approach approved, no separation services provided.', [['Maintain VFR', [['vfr']]], S], 'Maintain VFR, ' + c.S + '.', 'You may fly the approach, but the controller isn\'t keeping other aircraft away from you. Your safety pilot\'s eyes matter.', 'JO 7110.65 4-8-11; ' + SRC.prac),
      step(A, 'You are IFR, on the missed approach.', c.S + ', cleared to DILLY, hold northwest as published. Expect further clearance one eight four five. Time now one eight three zero.', [['DILLY', [['dilly', 'delhi', 'dilley']]], ['As published', [['published']]], ['EFC 1845', [['1845']]], S], 'Cleared to DILLY, hold northwest as published, expect further clearance one eight four five, ' + c.S + '.', 'Write down the EFC time. It is your plan if the radios quit.', 'AIM 5-3-8'),
      step(A, 'You are IFR, just short of the final approach fix.', c.S + ', cancel approach clearance, turn left heading ' + R.say('120') + ', climb and maintain ' + R.alt(9500) + '.', [['Heading 120', [['120']]], ['Altitude 9,500', [['9500']]], ['Approach clearance canceled', [['cancel']]], S], 'Cancel approach clearance, left heading one two zero, climb and maintain ' + R.alt(9500) + ', ' + c.S + '.', 'Do it now, then sort out why. Read it back in the order you got it.', SRC.rb),
      step(A, 'You are leaving the area.', c.S + ', radar service terminated, squawk VFR, frequency change approved.', [['Squawk VFR', [['vfr', '1200']]], S], 'Squawk VFR, ' + c.S + '.', 'Set 1200. From here, nobody is watching you on radar.', 'AIM 4-1-20')
    ]);
  };
  R.cap2 = s => cap(R.say(s));

  /* ---------- the page ---------- */
  let uid = 0;
  LT.logic.radio = R;
  LT.widgets['radio-trainer'] = function (el) {
    const id = 'rt' + (++uid), talk = typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';
    let sign = '744RB'; try { sign = localStorage.getItem('radio-sign') || sign; } catch (_) { /* private mode */ }
    const st = { mode: 'rnav' }; let steps, i, tally, done;
    const w = shell(el, 'Talk to Phoenix Approach', '<div class="ht-panel">' +
      '<div class="ht-field"><label for="' + id + 'm">What do you want to practice?</label><select id="' + id + 'm" data-k="mode"><option value="rnav">RNAV 21L: VFR, then missed</option><option value="ils">ILS 21L: IFR, then missed</option><option value="vor">VOR 12: VFR, full stop</option><option value="quick">Quick calls, mixed up</option></select></div>' +
      '<div class="ht-field craft rt-cs"><label for="' + id + 'c"><span>Your call sign</span></label><input id="' + id + 'c" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="6" value="' + esc(sign) + '"></div><div class="rt-run"></div></div>');
    const box = w.q('.rt-run');
    function speak(t) { if (!talk) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'en-US'; u.rate = 1.12; speechSynthesis.speak(u); } catch (_) { /* the text is still there */ } }
    function start() { if (talk) speechSynthesis.cancel(); steps = R.make(st.mode, sign); i = 0; tally = { ok: 0, all: 0, miss: {} }; draw(false); }
    function draw(auto) {
      const s = steps[i]; done = false;
      w.top.textContent = 'Call ' + (i + 1) + ' of ' + steps.length;
      box.innerHTML = '<p class="rt-freq">' + s.who + '</p>' + (s.sit ? '<p>' + esc(s.sit) + '</p>' : '') +
        (s.atc ? '<div class="tl-btns">' + (talk ? '<button type="button" class="btn btn-primary" data-a="play">Hear the call</button>' : '') + '<button type="button" class="btn" data-a="show" aria-expanded="false">Show text</button></div><p class="clearance" hidden>"' + esc(s.atc) + '"</p>' : '') +
        '<div class="ht-field"><label for="' + id + 'r">Your reply</label><textarea id="' + id + 'r" rows="3" autocomplete="off" spellcheck="false" placeholder="Say it out loud with your keyboard\'s microphone, or type it"></textarea></div>' +
        (st.mode === 'quick' ? '<p class="small muted">If a call isn\'t for you, leave this empty and press Check.</p>' : '') +
        '<div class="tl-btns"><button type="button" class="btn btn-primary" data-a="check">Check</button><button type="button" class="btn" data-a="see">Just show me</button></div><div class="ht-result" aria-live="polite" hidden></div>';
      if (auto && s.atc) speak(s.atc);
    }
    function reveal(graded) {
      if (done) return;
      const s = steps[i], v = w.q('textarea').value.trim(); let head, list = '';
      if (graded && !v && s.need.length) { const r = w.q('.ht-result'); r.hidden = false; r.innerHTML = '<p>Say or type your reply first, or press "Just show me".</p>'; return; }
      done = true;
      if (!s.need.length) { const ok = !v; head = graded ? (ok ? 'Right, not for you' : 'That call wasn\'t for you') : 'Not for you'; if (graded) { tally.all++; if (ok) tally.ok++; else tally.miss['Listening for your own call sign'] = 1; } }
      else {
        const r = R.check(s, v), n = r.filter(x => x.ok).length;
        if (graded) { r.forEach(x => { tally.all++; if (x.ok) tally.ok++; else { const k = x.label.replace(/ (\d|HUMTY|VOR|ILS|RNAV).*$/, '').replace(/:.*/, ''); tally.miss[k] = (tally.miss[k] || 0) + 1; } }); head = n === r.length ? 'All of it' : n + ' of ' + r.length; } else head = 'What to say';
        list = '<ul class="rt-list">' + r.map(x => '<li' + (graded ? ' class="' + (x.ok ? 'ok' : 'no') + '"' : '') + '>' + (graded ? '<b>' + (x.ok ? 'Said' : 'Missed') + '</b> ' : '') + esc(x.label) + '</li>').join('') + '</ul>';
      }
      if (s.atc) { w.q('.clearance').hidden = false; const b = w.q('[data-a="show"]'); b.hidden = true; }
      w.qa('[data-a="check"],[data-a="see"]').forEach(b => { b.disabled = true; });
      const r = w.q('.ht-result'); r.hidden = false;
      r.innerHTML = verdict(head, graded && (list.includes('class="no"') || /wasn/.test(head)) ? 'c-teardrop' : 'c-parallel', []) + list + '<p class="label">One good way to say it</p><p class="clearance">' + esc(s.model) + '</p><p>' + esc(s.why) + '</p><p class="small muted">Source: ' + esc(s.src) + '</p><div class="tl-btns">' + (talk && s.need.length ? '<button type="button" class="btn" data-a="model">Hear it</button>' : '') + '<button type="button" class="btn btn-primary" data-a="next">' + (i + 1 < steps.length ? 'Next call' : 'Finish') + '</button></div>';
    }
    function finish() {
      w.top.textContent = 'Done';
      const m = Object.entries(tally.miss).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => esc(x[0]));
      box.innerHTML = '<div class="ht-result" aria-live="polite">' + (tally.all ? verdict(tally.ok + ' of ' + tally.all + ' items', m.length ? 'c-teardrop' : 'c-parallel', [m.length ? 'Work on: <b>' + m.join('</b>, <b>') + '</b>.' : 'Nothing missed. Try it without showing the text.']) : verdict('End of the flight', '', ['Run it again and press Check this time to get a score.'])) + '</div><div class="tl-btns"><button type="button" class="btn btn-primary" data-a="again">Fly it again</button></div>';
    }
    w.q('select').addEventListener('change', e => { st.mode = e.target.value; start(); });
    w.q('.rt-cs input').addEventListener('change', e => { sign = R.sign(e.target.value).full; e.target.value = sign; try { localStorage.setItem('radio-sign', sign); } catch (_) { /* private mode */ } start(); });
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
      if (a === 'play') speak(steps[i].atc);
      if (a === 'model') speak(steps[i].model);
      if (a === 'show') { const p = w.q('.clearance'); p.hidden = !p.hidden; b.textContent = p.hidden ? 'Show text' : 'Hide text'; b.setAttribute('aria-expanded', String(!p.hidden)); }
      if (a === 'check') reveal(true);
      if (a === 'see') reveal(false);
      if (a === 'again') start();
      if (a === 'next') { if (++i < steps.length) draw(true); else finish(); }
    });
    start();
  };
  if (typeof module === 'object' && module.exports) module.exports = R;
})(typeof window !== 'undefined' ? window : globalThis);
