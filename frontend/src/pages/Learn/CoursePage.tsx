
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, BookOpen, Clock, CheckCircle2, Circle, PlayCircle } from 'lucide-react';
import api from '@/api/client';
import { PageSpinner } from '@/components/ui/PageSpinner';
import { ErrorState } from '@/components/ui/States';

type Lesson = {
  id: string;
  slug: string;
  title: string;
  readTimeMin: number;
  sortOrder: number;
  completed: boolean;
};

type Course = {
  id: string;
  slug: string;
  title: string;
  category: string;
  description: string;
  lessons: Lesson[];
};

export default function CoursePage() {
  const { courseSlug } = useParams<{ courseSlug: string }>();

  const {
    data: course,
    isLoading,
    isError,
    refetch,
  } = useQuery<Course>({
    queryKey: ['course', courseSlug],
    queryFn: () => api.get(`/courses/${courseSlug}`).then(res => res.data),
    enabled: !!courseSlug,
  });

  if (isLoading) return <PageSpinner />;

  if (isError || !course) {
    return (
      <ErrorState
        message="Could not load this course."
        onRetry={refetch}
      />
    );
  }

  const lessons = course.lessons ?? [];
  const completedCount = lessons.filter(lesson => lesson.completed).length;
  const totalLessons = lessons.length;
  const progress = totalLessons
    ? Math.round((completedCount / totalLessons) * 100)
    : 0;

  const totalMinutes = lessons.reduce(
    (total, lesson) => total + lesson.readTimeMin,
    0
  );

  const nextLesson = lessons.find(lesson => !lesson.completed);

  return (
    <div
      style={{
        padding: 'var(--space-8) var(--space-6)',
        maxWidth: 'var(--content-max)',
        margin: '0 auto',
      }}
    >
      {/* Back link */}
      <Link
        to="/learn"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 'var(--space-2)',
          color: 'var(--color-muted)',
          textDecoration: 'none',
          fontSize: 'var(--text-sm)',
          marginBottom: 'var(--space-6)',
        }}
      >
        <ArrowLeft size={16} />
        Back to courses
      </Link>

      {/* Course heading */}
      <div
        style={{
          padding: 'var(--space-7)',
          background: 'var(--color-surface)',
          border: '1px solid var(--color-hairline)',
          borderRadius: 'var(--radius-lg)',
          marginBottom: 'var(--space-8)',
        }}
      >
        <span
          style={{
            fontSize: 'var(--text-xs)',
            fontWeight: 700,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: 'var(--color-accent)',
          }}
        >
          {course.category.replace('-', ' ')}
        </span>

        <h1
          style={{
            fontFamily: 'var(--font-serif)',
            fontSize: 'var(--text-3xl)',
            fontWeight: 500,
            color: 'var(--color-ink)',
            marginTop: 'var(--space-3)',
          }}
        >
          {course.title}
        </h1>

        <p
          style={{
            color: 'var(--color-muted)',
            fontSize: 'var(--text-md)',
            lineHeight: 1.7,
            marginTop: 'var(--space-3)',
            maxWidth: '65ch',
          }}
        >
          {course.description}
        </p>

        {/* Course statistics */}
        <div
          style={{
            display: 'flex',
            gap: 'var(--space-6)',
            flexWrap: 'wrap',
            marginTop: 'var(--space-6)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <BookOpen size={16} color="var(--color-accent)" />
            <span style={{ fontSize: 'var(--text-sm)', color: 'var(--color-muted)' }}>
              {totalLessons} lessons
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Clock size={16} color="var(--color-accent)" />
            <span style={{ fontSize: 'var(--text-sm)', color: 'var(--color-muted)' }}>
              {totalMinutes} min total
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={16} color="var(--color-gain)" />
            <span style={{ fontSize: 'var(--text-sm)', color: 'var(--color-muted)' }}>
              {completedCount}/{totalLessons} completed
            </span>
          </div>
        </div>

        {/* Progress */}
        <div style={{ marginTop: 'var(--space-6)' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              marginBottom: 'var(--space-2)',
              fontSize: 'var(--text-xs)',
              color: 'var(--color-muted)',
            }}
          >
            <span>Your learning progress</span>
            <strong>{progress}%</strong>
          </div>

          <div
            style={{
              height: 7,
              background: 'var(--color-hairline)',
              borderRadius: 'var(--radius-pill)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${progress}%`,
                background: 'var(--color-accent)',
                borderRadius: 'var(--radius-pill)',
                transition: 'width 300ms ease',
              }}
            />
          </div>
        </div>
      </div>

      {/* Lessons heading */}
      <div style={{ marginBottom: 'var(--space-4)' }}>
        <h2
          style={{
            fontFamily: 'var(--font-serif)',
            fontSize: 'var(--text-2xl)',
            fontWeight: 500,
            color: 'var(--color-ink)',
          }}
        >
          Course lessons
        </h2>

        <p
          style={{
            color: 'var(--color-muted)',
            fontSize: 'var(--text-sm)',
            marginTop: 'var(--space-2)',
          }}
        >
          Follow the lessons in order and build your financial knowledge.
        </p>
      </div>

      {/* Lesson list */}
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {lessons.map((lesson, index) => (
          <Link
            key={lesson.id}
            to={`/learn/${course.slug}/${lesson.slug}`}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-4)',
              padding: 'var(--space-5)',
              borderBottom: '1px solid var(--color-hairline)',
              textDecoration: 'none',
              color: 'inherit',
              transition: 'background var(--transition-fast)',
            }}
            onMouseEnter={e => {
              e.currentTarget.style.background = 'var(--color-bg)';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.background = 'transparent';
            }}
          >
            <div
              style={{
                width: 42,
                height: 42,
                flexShrink: 0,
                borderRadius: 'var(--radius-md)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: lesson.completed
                  ? 'var(--color-bg)'
                  : 'var(--color-surface)',
                color: lesson.completed
                  ? 'var(--color-gain)'
                  : 'var(--color-accent)',
                border: '1px solid var(--color-hairline)',
              }}
            >
              {lesson.completed
                ? <CheckCircle2 size={20} />
                : <Circle size={20} />}
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  fontSize: 'var(--text-xs)',
                  color: 'var(--color-muted)',
                  marginBottom: 4,
                }}
              >
                LESSON {index + 1}
              </div>

              <div
                style={{
                  fontSize: 'var(--text-md)',
                  fontWeight: 600,
                  color: 'var(--color-ink)',
                }}
              >
                {lesson.title}
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                  marginTop: 5,
                  fontSize: 'var(--text-xs)',
                  color: 'var(--color-muted)',
                }}
              >
                <Clock size={12} />
                {lesson.readTimeMin} min read
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                color: lesson.completed
                  ? 'var(--color-gain)'
                  : 'var(--color-accent)',
                fontSize: 'var(--text-sm)',
                fontWeight: 600,
                whiteSpace: 'nowrap',
              }}
            >
              {lesson.completed ? 'Completed' : 'Start'}
              <PlayCircle size={17} />
            </div>
          </Link>
        ))}
      </div>

      {/* Continue learning */}
      {nextLesson && (
        <div style={{ marginTop: 'var(--space-7)' }}>
          <Link
            to={`/learn/${course.slug}/${nextLesson.slug}`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 'var(--space-2)',
              padding: 'var(--space-3) var(--space-5)',
              borderRadius: 'var(--radius-md)',
              background: 'var(--color-ink)',
              color: '#fff',
              textDecoration: 'none',
              fontSize: 'var(--text-sm)',
              fontWeight: 600,
            }}
          >
            Continue learning
            <PlayCircle size={16} />
          </Link>
        </div>
      )}

      {totalLessons > 0 && progress === 100 && (
        <p
          style={{
            marginTop: 'var(--space-6)',
            color: 'var(--color-gain)',
            fontWeight: 600,
          }}
        >
          Congratulations! You have completed this course.
        </p>
      )}
    </div>
  );
}
