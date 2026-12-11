import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, SafeAreaView, View, Text, StyleSheet, ScrollView } from 'react-native';
import { colors } from '../../theme/colors';
import { fontSize, radius, spacing } from '../../theme/tokens';
import { Button } from '../common/Button';
import { OptionCard } from '../common/OptionCard';
import { Stepper } from '../common/Stepper';
import { CATEGORY_MAP } from '../../data/categories';
import { useLogStore } from '../../store/logStore';
import { hapticSelect, hapticSuccess } from '../../services/haptics';
import type { MoodValue, FlowValue, ScaleValue } from '../../types/logging';
import type { IconName } from '../../types/icons';
import {
  buildFlowSteps,
  assembleEntries,
  insightOfTheDay,
  emptyAnswers,
  RITUAL_SYMPTOM_IDS,
  type FlowAnswers,
  type FlowStepId,
} from '../../lib/dailyFlow';
import { LoggedCheck } from './LoggedCheck';

/** How long a picked answer stays on screen before the step moves on. */
const ADVANCE_MS = 250;
const HINT_SINGLE = 'Pick the one that fits best.';
const HINT_MULTI = 'Tap all that apply.';

interface Option<V> {
  value: V;
  icon: IconName;
  label: string;
}

const MOODS: Option<MoodValue>[] = [
  { value: 'great', icon: 'moodGreat', label: 'Great' },
  { value: 'good', icon: 'moodGood', label: 'Good' },
  { value: 'okay', icon: 'moodOkay', label: 'Okay' },
  { value: 'low', icon: 'moodLow', label: 'Low' },
  { value: 'bad', icon: 'moodBad', label: 'Rough' },
];

const FLOWS: Option<FlowValue | 'none'>[] = [
  { value: 'light', icon: 'flowLight', label: 'Light' },
  { value: 'medium', icon: 'flowMedium', label: 'Medium' },
  { value: 'heavy', icon: 'flowHeavy', label: 'Heavy' },
  { value: 'none', icon: 'flowNone', label: 'No flow' },
];

const ENERGY: Option<ScaleValue>[] = [
  { value: 1, icon: 'energyEmpty', label: 'Empty' },
  { value: 2, icon: 'energyLow', label: 'Low' },
  { value: 3, icon: 'energyOkay', label: 'Okay' },
  { value: 4, icon: 'energyGood', label: 'Good' },
  { value: 5, icon: 'energyHigh', label: 'High' },
];

// One moon for every level: the label tells the five answers apart.
const SLEEP: Option<ScaleValue>[] = [
  { value: 1, icon: 'sleep', label: 'Poor' },
  { value: 2, icon: 'sleep', label: 'Meh' },
  { value: 3, icon: 'sleep', label: 'Okay' },
  { value: 4, icon: 'sleep', label: 'Good' },
  { value: 5, icon: 'sleep', label: 'Great' },
];

interface DailyFlowProps {
  visible: boolean;
  date: string;
  cycleDay: number | null;
  isLikelyPeriod: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

export function DailyFlow({
  visible,
  date,
  cycleDay,
  isLikelyPeriod,
  onClose,
  onSaved,
}: DailyFlowProps) {
  const saveLog = useLogStore((s) => s.saveLog);
  const logs = useLogStore((s) => s.logs);

  const steps = useMemo(() => buildFlowSteps({ isLikelyPeriod }), [isLikelyPeriod]);
  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<FlowAnswers>(emptyAnswers);
  // The pending 250 ms advance after a single-choice tap; at most one at a time.
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Insight is computed from history BEFORE today's entry is saved.
  const insight = useMemo(
    () => insightOfTheDay(Object.values(logs), date),
    [logs, date],
  );

  function cancelAdvance() {
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    advanceTimer.current = null;
  }

  useEffect(() => cancelAdvance, []);

  function reset() {
    cancelAdvance();
    setStepIndex(0);
    setAnswers(emptyAnswers());
  }

  function close() {
    reset();
    onClose();
  }

  function next() {
    setStepIndex((i) => Math.min(i + 1, steps.length - 1));
  }

  function back() {
    cancelAdvance();
    if (stepIndex === 0) close();
    else setStepIndex((i) => i - 1);
  }

  /** Single choice: save the answer, show it picked for a moment, then move on. Taps in between are ignored. */
  function pick(update: (a: FlowAnswers) => FlowAnswers) {
    if (advanceTimer.current) return;
    hapticSelect();
    setAnswers(update);
    advanceTimer.current = setTimeout(() => {
      advanceTimer.current = null;
      next();
    }, ADVANCE_MS);
  }

  function toggleSymptom(id: string) {
    hapticSelect();
    setAnswers((a) => ({ ...a, symptoms: { ...a.symptoms, [id]: !a.symptoms[id] } }));
  }

  function finish() {
    const entries = assembleEntries(answers);
    saveLog({ date, cycleDay: cycleDay ?? 1, entries });
    onSaved?.();
    reset();
  }

  const step = steps[stepIndex];

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={close}>
      <SafeAreaView style={styles.safe}>
        <Stepper variant="log" total={steps.length} current={stepIndex + 1} onBack={back} onClose={close} />

        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          {step !== 'insight' && (
            <StepHeader
              eyebrow={`Step ${stepIndex + 1} of ${steps.length}`}
              question={QUESTIONS[step]}
              hint={step === 'symptoms' ? HINT_MULTI : HINT_SINGLE}
            />
          )}

          {step === 'mood' && (
            <Choices options={MOODS} value={answers.mood} onPick={(mood) => pick((a) => ({ ...a, mood }))} />
          )}
          {step === 'flow' && (
            <Choices options={FLOWS} value={answers.flow} onPick={(flow) => pick((a) => ({ ...a, flow }))} />
          )}
          {step === 'energy' && (
            <Choices options={ENERGY} value={answers.energy} onPick={(energy) => pick((a) => ({ ...a, energy }))} />
          )}
          {step === 'sleep' && (
            <Choices options={SLEEP} value={answers.sleep} onPick={(sleep) => pick((a) => ({ ...a, sleep }))} />
          )}
          {step === 'symptoms' && (
            <StepSymptoms
              ids={RITUAL_SYMPTOM_IDS}
              selected={answers.symptoms}
              onToggle={toggleSymptom}
              onNext={next}
            />
          )}
          {step === 'insight' && <StepInsight insight={insight} cycleDay={cycleDay} onDone={finish} />}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

// ── Steps ─────────────────────────────────────────────────────────────────────

const QUESTIONS: Record<Exclude<FlowStepId, 'insight'>, string> = {
  flow: 'Period flow today?',
  mood: "How's today?",
  energy: "How's your energy?",
  sleep: 'How did you sleep?',
  symptoms: 'Anything else?',
};

function StepHeader({ eyebrow, question, hint }: { eyebrow: string; question: string; hint: string }) {
  return (
    <View style={styles.stepHeader}>
      <Text style={styles.eyebrow}>{eyebrow}</Text>
      <Text style={styles.question} accessibilityRole="header">
        {question}
      </Text>
      <Text style={styles.hint}>{hint}</Text>
    </View>
  );
}

/** A column of large answer cards for one single-choice step. */
function Choices<V extends string | number>({
  options,
  value,
  onPick,
}: {
  options: Option<V>[];
  value?: V;
  onPick: (v: V) => void;
}) {
  return (
    <View style={styles.choices}>
      {options.map((o) => (
        <OptionCard
          key={o.value}
          label={o.label}
          icon={o.icon}
          selected={value === o.value}
          onPress={() => onPick(o.value)}
        />
      ))}
    </View>
  );
}

function StepSymptoms({
  ids,
  selected,
  onToggle,
  onNext,
}: {
  ids: string[];
  selected: Record<string, boolean>;
  onToggle: (id: string) => void;
  onNext: () => void;
}) {
  const anySelected = Object.values(selected).some(Boolean);
  return (
    <View>
      <View style={styles.chips}>
        {ids.map((id) => {
          const cat = CATEGORY_MAP.get(id);
          if (!cat) return null;
          return (
            <OptionCard
              key={id}
              variant="chip"
              label={cat.label}
              selected={!!selected[id]}
              onPress={() => onToggle(id)}
            />
          );
        })}
      </View>
      <Button label={anySelected ? 'Next' : 'All good'} onPress={onNext} style={styles.cta} />
    </View>
  );
}

function StepInsight({
  insight,
  cycleDay,
  onDone,
}: {
  insight: string | null;
  cycleDay: number | null;
  onDone: () => void;
}) {
  useEffect(() => {
    hapticSuccess();
  }, []);
  return (
    <View style={styles.insightWrap}>
      <LoggedCheck />
      <Text style={styles.insightTitle} accessibilityRole="header">
        Logged for today
      </Text>
      {cycleDay !== null ? <Text style={styles.cycleDay}>Day {cycleDay} of your cycle.</Text> : null}
      <View style={styles.insightCard}>
        <Text style={styles.insightLabel}>Insight of the day</Text>
        <Text style={styles.insightText}>
          {insight ?? 'Keep logging and your personal patterns will start to appear here.'}
        </Text>
      </View>
      <Text style={styles.seeYou}>See you tomorrow</Text>
      <Button label="Done" onPress={onDone} style={styles.cta} />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  body: { paddingHorizontal: spacing.xl, paddingTop: spacing.xxl, paddingBottom: 40, flexGrow: 1 },
  stepHeader: { gap: spacing.xs, marginBottom: spacing.xl },
  eyebrow: { fontSize: fontSize.body, fontWeight: '600', color: colors.link },
  question: { fontSize: fontSize.question, fontWeight: '800', color: colors.text },
  hint: { fontSize: fontSize.body, color: colors.textSecondary },
  choices: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },

  // Done
  insightWrap: { alignItems: 'center', flexGrow: 1, justifyContent: 'center' },
  insightTitle: {
    fontSize: fontSize.question,
    fontWeight: '800',
    color: colors.text,
    marginTop: spacing.lg,
    textAlign: 'center',
  },
  cycleDay: { fontSize: fontSize.row, color: colors.textSecondary, marginTop: spacing.sm, textAlign: 'center' },
  insightCard: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: radius.cta,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginTop: spacing.xxl,
    marginBottom: spacing.xxl,
  },
  insightLabel: {
    fontSize: fontSize.caption,
    fontWeight: '600',
    color: colors.fertileText,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: spacing.sm,
  },
  insightText: { fontSize: fontSize.button, color: colors.text, lineHeight: 23 },
  seeYou: { fontSize: fontSize.body, color: colors.textSecondary, marginBottom: spacing.xxxl },

  // Shared
  cta: { marginTop: spacing.xxxl, alignSelf: 'stretch' },
});
