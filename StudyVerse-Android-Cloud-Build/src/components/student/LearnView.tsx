import { useMemo, useState } from 'react';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Grid } from '@astryxdesign/core/Grid';
import { Card } from '@astryxdesign/core/Card';
import { ClickableCard } from '@astryxdesign/core/ClickableCard';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { TabList, Tab } from '@astryxdesign/core/TabList';
import { Drawer } from '@astryxdesign/core/Drawer';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Selector } from '@astryxdesign/core/Selector';
import { TextArea } from '@astryxdesign/core/TextArea';
import { Badge } from '@astryxdesign/core/Badge';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Blockquote } from '@astryxdesign/core/Blockquote';
import { Icon } from '@astryxdesign/core/Icon';
import { useToast } from '@astryxdesign/core/Toast';
import { BookOpen, Layers, Plus } from 'lucide-react';
import { t } from '../../client/i18n.ts';
import { apiRequest } from '../../client/api.ts';
import type {
  FlashcardItem,
  Language,
  StudyMethod,
  SubjectItem,
} from '../../shared/types.ts';

interface LearnViewProps {
  lang: Language;
  isMobile: boolean;
  methods: StudyMethod[];
  flashcards: FlashcardItem[];
  subjects: SubjectItem[];
  onRefreshLearning: () => Promise<void>;
}

export function LearnView({
  lang,
  isMobile,
  methods,
  flashcards,
  subjects,
  onRefreshLearning,
}: LearnViewProps) {
  const strings = t(lang);
  const showToast = useToast();
  const [activeTab, setActiveTab] = useState<'methods' | 'flashcards'>('methods');

  const [selectedMethod, setSelectedMethod] = useState<StudyMethod | null>(null);

  const [cardIndex, setCardIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [addCardOpen, setAddCardOpen] = useState(false);
  const [newCardSubject, setNewCardSubject] = useState(subjects[0]?.id || 'sub_gen');
  const [newCardFront, setNewCardFront] = useState('');
  const [newCardBack, setNewCardBack] = useState('');

  const nowIso = new Date().toISOString();
  const dueCards = useMemo(
    () => flashcards.filter((c) => !c.lastRating || c.nextReviewAt <= nowIso),
    [flashcards, nowIso]
  );
  const activeDeckList = dueCards.length > 0 ? dueCards : flashcards;
  const currentCard = activeDeckList[cardIndex % Math.max(1, activeDeckList.length)];

  async function handleRateCard(rating: 'again' | 'hard' | 'good' | 'easy') {
    if (!currentCard) return;
    try {
      await apiRequest('/api/flashcards/review', {
        method: 'POST',
        body: JSON.stringify({ flashcardId: currentCard.id, rating }),
      });
      setRevealed(false);
      setCardIndex((prev) => prev + 1);
      await onRefreshLearning();
      showToast({
        type: 'info',
        body: lang === 'bn' ? 'রিভিউ সময়সূচি আপডেট হয়েছে।' : 'Spaced repetition interval updated.',
      });
    } catch (err) {
      showToast({ type: 'error', body: err instanceof Error ? err.message : 'Failed to save review' });
    }
  }

  async function handleCreateCard() {
    if (!newCardFront.trim() || !newCardBack.trim()) return;
    try {
      await apiRequest('/api/flashcards', {
        method: 'POST',
        body: JSON.stringify({
          subjectId: newCardSubject,
          frontContent: newCardFront,
          backContent: newCardBack,
        }),
      });
      setNewCardFront('');
      setNewCardBack('');
      setAddCardOpen(false);
      await onRefreshLearning();
      showToast({ type: 'info', body: lang === 'bn' ? 'নতুন ফ্ল্যাশকার্ড যোগ হয়েছে।' : 'Flashcard created.' });
    } catch (err) {
      showToast({ type: 'error', body: err instanceof Error ? err.message : 'Could not create flashcard' });
    }
  }

  return (
    <VStack gap={5}>
      <VStack gap={1}>
        <Heading level={2}>{strings.learn.title}</Heading>
        <Text type="supporting">
          {lang === 'bn'
            ? 'মনোযোগ ধরে রাখা ও কার্যকরভাবে শেখার জন্য ১২টি সহজ কৌশল এবং ব্যক্তিগত ফ্ল্যাশকার্ড।'
            : 'Practical, evidence-informed study techniques and lightweight flashcards to support deep focus.'}
        </Text>
      </VStack>

      <TabList
        value={activeTab}
        onChange={(v) => setActiveTab(v as typeof activeTab)}
        hasDivider
      >
        <Tab value="methods" label={strings.learn.tabs.methods} icon={<Icon icon={BookOpen} size="sm" />} />
        <Tab
          value="flashcards"
          label={strings.learn.tabs.flashcards}
          icon={<Icon icon={Layers} size="sm" />}
          endContent={dueCards.length > 0 ? <Badge variant="info" label={String(dueCards.length)} /> : undefined}
        />
      </TabList>

      {/* 1. Study Methods Library */}
      {activeTab === 'methods' && (
        <Grid columns={{ minWidth: 240, max: 3, repeat: 'fit' }} gap={3}>
          {methods.map((method, idx) => (
            <ClickableCard
              key={method.id}
              label={lang === 'bn' ? method.titleBn : method.titleEn}
              padding={isMobile ? 4 : 5}
              elevation="low"
              onClick={() => setSelectedMethod(method)}
            >
              <VStack gap={2}>
                <Text type="supporting" size="xsm">
                  {String(idx + 1).padStart(2, '0')}
                </Text>
                <Heading level={4}>{lang === 'bn' ? method.titleBn : method.titleEn}</Heading>
                <Text type="supporting" size="sm" maxLines={3}>
                  {lang === 'bn' ? method.summaryBn : method.summaryEn}
                </Text>
              </VStack>
            </ClickableCard>
          ))}
        </Grid>
      )}

      {/* 2. Personal Flashcards */}
      {activeTab === 'flashcards' && (
        <VStack gap={4}>
          <HStack justify="between" align="center" wrap="wrap" gap={3}>
            <Text type="supporting">
              {lang === 'bn'
                ? `আজ রিভিউয়ের জন্য বাকি: ${dueCards.length} টি কার্ড · মোট কার্ড: ${flashcards.length}`
                : `Due today: ${dueCards.length} cards · Total cards: ${flashcards.length}`}
            </Text>
            <Button
              variant="primary"
              icon={<Icon icon={Plus} size="sm" />}
              label={strings.learn.addCard}
              onClick={() => setAddCardOpen(true)}
            />
          </HStack>

          {!currentCard ? (
            <EmptyState
              title={lang === 'bn' ? 'কোনো ফ্ল্যাশকার্ড নেই' : 'No flashcards yet'}
              description={lang === 'bn' ? 'প্রথম কার্ড তৈরি করো।' : 'Create your first active-recall flashcard.'}
              actions={<Button variant="primary" label={strings.learn.addCard} onClick={() => setAddCardOpen(true)} />}
            />
          ) : (
            <Card padding={6} elevation="low" maxWidth={720}>
              <VStack gap={5}>
                <HStack justify="between" align="center" wrap="wrap" gap={2}>
                  <Text type="supporting" size="sm">
                    {currentCard.deckTitle} · {lang === 'bn' ? currentCard.subjectNameBn : currentCard.subjectNameEn}
                  </Text>
                  <Badge
                    variant={dueCards.length > 0 ? 'warning' : 'success'}
                    label={
                      dueCards.length > 0
                        ? `${dueCards.length} ${lang === 'bn' ? 'টি বাকি' : 'due'}`
                        : lang === 'bn'
                        ? 'সব রিভিউ সম্পন্ন'
                        : 'All caught up'
                    }
                  />
                </HStack>

                <Card padding={6} variant="muted">
                  <VStack gap={4}>
                    <Text type="supporting" size="xsm">
                      {lang === 'bn' ? 'প্রশ্ন / স্মরণ করো:' : 'Prompt (Try recalling before revealing):'}
                    </Text>
                    <Heading level={3}>{currentCard.frontContent}</Heading>
                    {revealed && (
                      <>
                        <Divider />
                        <Text type="supporting" size="xsm">
                          {lang === 'bn' ? 'উত্তর:' : 'Answer:'}
                        </Text>
                        <Text type="large">{currentCard.backContent}</Text>
                      </>
                    )}
                  </VStack>
                </Card>

                {!revealed ? (
                  <Button
                    variant="primary"
                    size="lg"
                    label={strings.learn.revealAnswer}
                    onClick={() => setRevealed(true)}
                  />
                ) : (
                  <VStack gap={2}>
                    <Text type="supporting" size="sm">
                      {lang === 'bn'
                        ? 'কতটা সহজে মনে করতে পারলে?'
                        : 'Rate your recall to schedule the next check-in:'}
                    </Text>
                    <HStack gap={2} wrap="wrap">
                      <Button variant="destructive" label={lang === 'bn' ? 'আবার (Again)' : 'Again'} onClick={() => void handleRateCard('again')} />
                      <Button variant="secondary" label={lang === 'bn' ? 'কঠিন (Hard)' : 'Hard'} onClick={() => void handleRateCard('hard')} />
                      <Button variant="primary" label={lang === 'bn' ? 'ভালো (Good)' : 'Good'} onClick={() => void handleRateCard('good')} />
                      <Button variant="secondary" label={lang === 'bn' ? 'সহজ (Easy)' : 'Easy'} onClick={() => void handleRateCard('easy')} />
                    </HStack>
                  </VStack>
                )}
              </VStack>
            </Card>
          )}
        </VStack>
      )}

      {/* Study Method Detail Drawer */}
      <Drawer
        isOpen={Boolean(selectedMethod)}
        onOpenChange={(open) => {
          if (!open) setSelectedMethod(null);
        }}
        label={selectedMethod ? (lang === 'bn' ? selectedMethod.titleBn : selectedMethod.titleEn) : 'Method'}
        width={isMobile ? '100%' : 480}
        padding={isMobile ? 4 : 5}
      >
        {selectedMethod && (
          <VStack gap={4}>
            <Heading level={3}>{lang === 'bn' ? selectedMethod.titleBn : selectedMethod.titleEn}</Heading>
            <Text type="body">{lang === 'bn' ? selectedMethod.summaryBn : selectedMethod.summaryEn}</Text>

            <Card padding={4} variant="muted">
              <VStack gap={1}>
                <Text type="label" weight="semibold">
                  {lang === 'bn' ? 'কখন ব্যবহার করবে' : 'When to use'}
                </Text>
                <Text type="body" size="sm">
                  {lang === 'bn' ? selectedMethod.whenToUseBn : selectedMethod.whenToUseEn}
                </Text>
              </VStack>
            </Card>

            <VStack gap={2}>
              <Text type="label" weight="semibold">
                {lang === 'bn' ? 'ধাপে ধাপে নির্দেশনা' : 'Step-by-step'}
              </Text>
              {(lang === 'bn' ? selectedMethod.stepsBn : selectedMethod.stepsEn).map((st, idx) => (
                <Text key={st} type="body" size="sm">
                  {idx + 1}. {st}
                </Text>
              ))}
            </VStack>

            <Blockquote>
              {lang === 'bn' ? selectedMethod.exampleBn : selectedMethod.exampleEn}
            </Blockquote>

            <Card padding={4}>
              <VStack gap={2}>
                <Text type="label" weight="semibold">
                  {lang === 'bn' ? 'এখনই চেষ্টা করো' : 'Try it now'}
                </Text>
                <Text type="body" size="sm">
                  {lang === 'bn' ? selectedMethod.tryActivityBn : selectedMethod.tryActivityEn}
                </Text>
                <Divider />
                <Text type="supporting" size="xsm">
                  {lang === 'bn' ? 'প্রতিফলন প্রশ্ন: ' : 'Reflection: '}
                  {lang === 'bn' ? selectedMethod.reflectionBn : selectedMethod.reflectionEn}
                </Text>
              </VStack>
            </Card>

            <Text type="supporting" size="xsm">
              {lang === 'bn' ? 'গবেষণা সূত্র: ' : 'Research note: '}
              {selectedMethod.evidenceNote}
            </Text>
          </VStack>
        )}
      </Drawer>

      {/* Create Flashcard Dialog */}
      <Dialog isOpen={addCardOpen} onOpenChange={setAddCardOpen} purpose="form" padding={5}>
        <VStack gap={4}>
          <DialogHeader title={strings.learn.addCard} onOpenChange={setAddCardOpen} />
          <Selector
            label={lang === 'bn' ? 'ক্যাটাগরি' : 'Category'}
            value={newCardSubject}
            onChange={(v) => v && setNewCardSubject(v)}
            options={subjects.map((s) => ({ value: s.id, label: lang === 'bn' ? s.nameBn : s.nameEn }))}
          />
          <TextArea
            label={lang === 'bn' ? 'সামনের অংশ (প্রশ্ন)' : 'Front (Prompt / Question)'}
            value={newCardFront}
            onChange={setNewCardFront}
            rows={2}
          />
          <TextArea
            label={lang === 'bn' ? 'পিছনের অংশ (উত্তর)' : 'Back (Answer)'}
            value={newCardBack}
            onChange={setNewCardBack}
            rows={3}
          />
          <HStack justify="end" gap={2}>
            <Button variant="secondary" label={lang === 'bn' ? 'বাতিল' : 'Cancel'} onClick={() => setAddCardOpen(false)} />
            <Button variant="primary" label={lang === 'bn' ? 'সংরক্ষণ' : 'Save Card'} onClick={() => void handleCreateCard()} />
          </HStack>
        </VStack>
      </Dialog>
    </VStack>
  );
}
