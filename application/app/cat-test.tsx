import React, { useEffect, useState } from 'react';
import { BackHandler, Image, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Text, TextInput } from '@/components/ui/Text';
import {
  answerText,
  AXES,
  AXIS_NAME,
  decodeResult,
  DECODE_MESSAGE,
  encodeResult,
  ORDER,
  QUESTION_COUNT,
  questionText,
  randomAnswers,
  scoreQuiz,
  TYPES,
  type Answer,
  type Audience,
  type TypeKey,
} from '@/cat/catQuiz';
import { makeStyles } from '@/theme/theme';

/*
 * 공부 고양이 테스트 시험판(docs/designs/left30-cat-test.md). 개발용 도구에서만 들어온다.
 * 시작 → 문항 1~8 → 결과, 웹 코드 붙여넣기, 건너뛰기. 고양이 성격에 저장하지 않는다(CT1: 감독·모션 뒤).
 * 유형 그림은 자리표시로 지금 있는 삼색이 포즈를 빌려 쓴다.
 */

const IMG: Record<TypeKey, number> = {
  l: require('@/assets/cat/calico_loaf.png'),
  c: require('@/assets/cat/calico_tail_up.png'),
  a: require('@/assets/cat/calico_sit_watch.png'),
  cl: require('@/assets/cat/calico_sleep.png'),
  al: require('@/assets/cat/calico_groom.png'),
  ac: require('@/assets/cat/calico_yawn.png'),
};

type Step =
  | { kind: 'start' }
  | { kind: 'question'; index: number }
  | { kind: 'result'; answers: Answer[]; who: Audience; how: 'test' | 'paste' }
  | { kind: 'paste' }
  | { kind: 'skipped'; answers: Answer[] };

export default function CatTestScreen() {
  const styles = useStyles();
  const router = useRouter();
  const [step, setStep] = useState<Step>({ kind: 'start' });
  const [who, setWho] = useState<Audience>(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [code, setCode] = useState('');
  const [error, setError] = useState<{ text: string; newer: boolean } | null>(null);

  const back = () => {
    if (step.kind === 'question' && step.index > 0) setStep({ kind: 'question', index: step.index - 1 });
    else if (step.kind === 'start') router.back();
    else setStep({ kind: 'start' });
    return true;
  };
  // 안드로이드 뒤로 버튼도 화면 안에서 한 단계씩(문항은 앞 문항으로)
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', back);
    return () => sub.remove();
  });

  const begin = (w: Audience) => {
    setWho(w);
    setAnswers([]);
    setStep({ kind: 'question', index: 0 });
  };

  const pick = (index: number, col: Answer) => {
    const next = [...answers];
    next[index] = col;
    setAnswers(next);
    if (index < QUESTION_COUNT - 1) setStep({ kind: 'question', index: index + 1 });
    else setStep({ kind: 'result', answers: next, who, how: 'test' });
  };

  const paste = () => {
    const d = decodeResult(code);
    if (!d.ok) {
      setError({ text: DECODE_MESSAGE[d.reason], newer: d.reason === 'newer' });
      return;
    }
    setError(null);
    setStep({ kind: 'result', answers: d.answers, who: d.who, how: 'paste' });
  };

  const top = (label?: string) => (
    <View style={styles.top}>
      <Pressable style={styles.back} onPress={back} accessibilityRole='button' accessibilityLabel='뒤로'>
        <Text style={styles.backText}>‹</Text>
      </Pressable>
      {label ? <Text style={styles.prog}>{label}</Text> : null}
    </View>
  );

  if (step.kind === 'start') {
    return (
      <View style={styles.screen}>
        {top()}
        <Text style={styles.big}>함께 공부할 고양이를{'\n'}데려올게요</Text>
        <Text style={styles.subt}>8문항, 1분이면 끝나요</Text>
        <View style={styles.grow} />
        <Pressable style={styles.btn} onPress={() => begin(0)} accessibilityRole='button'>
          <Text style={styles.btnText}>학생 · 수험생</Text>
        </Pressable>
        <Pressable style={[styles.btn, styles.btnLine]} onPress={() => begin(1)} accessibilityRole='button'>
          <Text style={styles.btnLineText}>직장인 · 자격증</Text>
        </Pressable>
        <Pressable style={styles.link} onPress={() => { setError(null); setStep({ kind: 'paste' }); }} accessibilityRole='button'>
          <Text style={styles.linkText}>웹에서 이미 했어요</Text>
        </Pressable>
        <Pressable style={styles.link} onPress={() => setStep({ kind: 'skipped', answers: randomAnswers() })} accessibilityRole='button'>
          <Text style={styles.linkText}>건너뛰기</Text>
        </Pressable>
      </View>
    );
  }

  if (step.kind === 'question') {
    const i = step.index;
    return (
      <View style={styles.screen}>
        {top(`${i + 1} / ${QUESTION_COUNT}`)}
        <View style={styles.bar}>
          <View style={[styles.barFill, { width: `${((i + 1) / QUESTION_COUNT) * 100}%` }]} />
        </View>
        <Text style={styles.q}>{questionText(i, who)}</Text>
        {ORDER[i].map((col) => (
          <Pressable
            key={col}
            style={({ pressed }) => [styles.ans, (pressed || answers[i] === col) && styles.ansOn]}
            onPress={() => pick(i, col)}
            accessibilityRole='button'
          >
            <Text style={styles.ansText}>{answerText(i, col, who)}</Text>
          </Pressable>
        ))}
      </View>
    );
  }

  if (step.kind === 'paste') {
    return (
      <View style={styles.screen}>
        {top()}
        <Text style={styles.big}>웹에서 받은 코드를{'\n'}넣어 주세요</Text>
        <Text style={styles.subt}>예: CAT-7K2QX</Text>
        <TextInput
          style={styles.input}
          value={code}
          onChangeText={(v) => { setCode(v); setError(null); }}
          placeholder='CAT-'
          autoCapitalize='characters'
          autoCorrect={false}
          maxLength={12}
          onSubmitEditing={paste}
        />
        <View style={styles.err}>
          {error ? <Text style={styles.errText}>{error.text}</Text> : null}
          {error?.newer ? (
            <Pressable onPress={() => setStep({ kind: 'start' })} accessibilityRole='button'>
              <Text style={styles.linkText}>여기서 테스트하기</Text>
            </Pressable>
          ) : null}
        </View>
        <View style={styles.grow} />
        <Pressable style={styles.btn} onPress={paste} accessibilityRole='button'>
          <Text style={styles.btnText}>결과 보기</Text>
        </Pressable>
      </View>
    );
  }

  if (step.kind === 'skipped') {
    const r = scoreQuiz(step.answers);
    return (
      <View style={styles.screen}>
        {top()}
        <Text style={styles.big}>건너뛰었어요</Text>
        <Text style={styles.subt}>
          무작위 성격이 정해져요(결과 화면 없이 다음 단계로).{'\n'}메뉴에서 나중에 테스트할 수 있어요.
        </Text>
        <Text style={styles.dev}>
          개발용: {AXES.map((k) => `${AXIS_NAME[k]} ${r.value[k].toFixed(2)}`).join(' · ')} ({TYPES[r.type].name})
        </Text>
        <View style={styles.grow} />
        <Pressable style={[styles.btn, styles.btnLine]} onPress={() => setStep({ kind: 'start' })} accessibilityRole='button'>
          <Text style={styles.btnLineText}>처음으로</Text>
        </Pressable>
      </View>
    );
  }

  // 결과
  const r = scoreQuiz(step.answers);
  const T = TYPES[r.type];
  const resultCode = encodeResult(step.answers, step.who);
  const share = () => {
    void Share.share({ message: `나랑 닮은 공부 고양이는 ${T.name} · ${T.line}\nleft30.app/cat/t/${r.type}?c=${resultCode}` });
  };
  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.screenScroll}>
      {top('나랑 닮은 공부 고양이')}
      <Image source={IMG[r.type]} style={styles.cat} resizeMode='contain' accessibilityIgnoresInvertColors />
      <Text style={styles.tname}>{T.name}</Text>
      <Text style={styles.tline}>{T.line}</Text>
      {AXES.map((k) => (
        <View key={k} style={styles.vrow} accessible accessibilityLabel={`${AXIS_NAME[k]} ${Math.round(r.value[k] * 100)}`}>
          <Text style={styles.vname}>{AXIS_NAME[k]}</Text>
          <View style={styles.track}>
            <View style={[styles.trackFill, { width: `${r.value[k] * 100}%` }]} />
          </View>
        </View>
      ))}
      <Text style={styles.code}>
        결과 코드 <Text style={styles.codeBold}>{resultCode}</Text>
      </Text>
      <Text style={styles.dev}>
        개발용: {step.how === 'paste' ? '코드 붙여넣기' : '테스트'} · {step.who ? '직장인' : '학생'} · 축 점수 l {r.score.l} · c {r.score.c} · a {r.score.a} · 좋아하는 자리 {T.fav}
      </Text>
      <View style={styles.grow} />
      <Pressable style={[styles.btn, styles.btnLine]} onPress={share} accessibilityRole='button'>
        <Text style={styles.btnLineText}>공유하기</Text>
      </Pressable>
      <Pressable style={styles.btn} onPress={() => setStep({ kind: 'start' })} accessibilityRole='button'>
        <Text style={styles.btnText}>이 고양이와 시작 (시험판: 처음으로)</Text>
      </Pressable>
    </ScrollView>
  );
}

const useStyles = makeStyles((t) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.wall, paddingHorizontal: 24, paddingTop: 36, paddingBottom: 24 },
    scroll: { flex: 1, backgroundColor: t.wall },
    screenScroll: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 36, paddingBottom: 24 },
    top: { flexDirection: 'row', alignItems: 'center', height: 48 },
    back: { width: 48, height: 48, justifyContent: 'center' },
    backText: { color: t.text, fontSize: 26 },
    prog: { color: t.sub, fontSize: 15, marginLeft: 'auto' },
    bar: { height: 4, backgroundColor: t.track, borderRadius: 2, marginBottom: 28 },
    barFill: { height: 4, backgroundColor: t.acc, borderRadius: 2 },
    q: { color: t.text, fontSize: 24, lineHeight: 33, marginTop: 8, marginBottom: 24 },
    ans: {
      minHeight: 64,
      justifyContent: 'center',
      paddingHorizontal: 18,
      paddingVertical: 12,
      marginBottom: 12,
      borderWidth: 1.5,
      borderColor: t.line,
      backgroundColor: t.sheet,
      borderRadius: 16,
    },
    ansOn: { borderColor: t.acc, backgroundColor: t.cell },
    ansText: { color: t.text, fontSize: 18, lineHeight: 25 },
    big: { color: t.text, fontSize: 26, lineHeight: 36, marginTop: 24, marginBottom: 8 },
    subt: { color: t.sub, fontSize: 16, lineHeight: 23, marginBottom: 24 },
    grow: { flexGrow: 1, minHeight: 16 },
    btn: { height: 56, borderRadius: 28, backgroundColor: t.acc, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
    btnText: { color: t.onAcc, fontSize: 18 },
    btnLine: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: t.border },
    btnLineText: { color: t.text, fontSize: 18 },
    link: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
    linkText: { color: t.sub, fontSize: 16, textDecorationLine: 'underline' },
    input: {
      height: 56,
      borderWidth: 1.5,
      borderColor: t.border,
      borderRadius: 14,
      backgroundColor: t.sheet,
      color: t.text,
      fontSize: 20,
      letterSpacing: 2,
      paddingHorizontal: 16,
    },
    err: { minHeight: 64, paddingTop: 8 },
    errText: { color: t.text, fontSize: 15, lineHeight: 21, marginBottom: 4 },
    cat: { width: '100%', height: 170, marginTop: 4 },
    tname: { color: t.text, fontSize: 30, lineHeight: 40, textAlign: 'center', marginTop: 8 },
    tline: { color: t.sub, fontSize: 17, lineHeight: 24, textAlign: 'center', marginBottom: 20 },
    vrow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
    vname: { color: t.text, fontSize: 15, width: 56 },
    track: { flex: 1, height: 10, borderRadius: 5, backgroundColor: t.track },
    trackFill: { height: 10, borderRadius: 5, backgroundColor: t.acc },
    code: { color: t.sub, fontSize: 15, textAlign: 'center', marginTop: 12 },
    codeBold: { color: t.text, fontSize: 20, letterSpacing: 2 },
    dev: { color: t.sub, fontSize: 12, lineHeight: 17, marginTop: 10, opacity: 0.8 },
  }),
);
