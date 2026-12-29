// Shared professional profile options used by every doctor and consultant
// signup/profile form so the same values are available everywhere.
export const EDUCATION_OPTIONS = [
  'MBBS',
  'MD',
  'MS',
  'BDS',
  'BHMS',
  'BAMS',
  'DNB',
  'M.Sc Psychology',
  'M.A. Psychology',
  'M.Phil Clinical Psychology',
  'PhD',
  'Other',
];

export const SPECIALIZATION_OPTIONS = [
  'General Medicine',
  'General Physician',
  'Cardiology',
  'Dermatology',
  'Pediatrics',
  'Gynecology',
  'Orthopedics',
  'Neurology',
  'Psychiatry',
  'Clinical Psychology',
  'Counseling Psychology',
  'Dentistry',
  'Other',
];

// The consultant onboarding form uses the same choices in profile editing.
export const CONSULTANT_SPECIALIZATIONS = ['Anxiety', 'Depression', 'OCD', 'Sleep', 'ADHD', 'Stress', 'Grief', 'Relationships', 'Parenting', 'Emotional difficulties', 'Life transitions'];

export const qualificationOptionsFor = (category, designation) => {
  if (designation === 'Psychiatrist') return ['MD Psychiatry', 'DNB Psychiatry', 'MBBS with Psychiatry specialization', 'Other'];
  if (designation === 'Clinical psychologist') return ['MA Clinical Psychology', 'MSc Clinical Psychology', 'MPhil Clinical Psychology', 'RCI recognized qualification', 'Other'];
  if (category === 'Clinical mental health') return ['MA Psychology', 'MSc Psychology', 'PsyD', 'Other'];
  if (category === 'Counselling professionals') return ['MA Counselling Psychology', 'MSc Counselling Psychology', 'PG Diploma in Counselling', 'Other'];
  if (category === 'Preventive mental wellness coaches') return ['ICF accredited coaching certification', 'Certified life coach', 'Other'];
  if (category === 'Complementary wellness practitioners') return ['Certified practitioner training', 'Yoga therapy certification', 'Other'];
  if (category === 'Corporate and institutional wellness consultants') return ['Organizational Psychology degree', 'EAP / workplace wellness certification', 'Other'];
  return ['Other'];
};
