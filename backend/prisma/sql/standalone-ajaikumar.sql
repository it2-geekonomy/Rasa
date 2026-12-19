INSERT INTO artists (
  id, name, slug, designation, biography, profile_image, social_links, is_active, created_at, updated_at
) VALUES (
  'a1000000-0000-4000-8000-0000000000b5',
  'Dr. B.S. Ajaikumar',
  'dr-bs-ajaikumar',
  'Festival Patron & Advisor',
  E'Dr. B. S. Ajaikumar is a radiation and medical oncologist, entrepreneur and philanthropist. He is the founder and chairman of HealthCare Global Enterprises Ltd. (HCG), and Festival Patron and Chief Advisor of RASA.\n\nHe trained at St. John''s Medical College, Bengaluru, completed residency at the University of Virginia Hospital, and a fellowship in radiation and medical oncology at MD Anderson Cancer Center in Houston. In 1989 he founded Bharath Hospital and Institute of Oncology in Mysuru, and later established HCG to make advanced cancer care accessible across India.\n\nAt RASA he leads the Interactive Discussion on Mahabharata in the Amphitheatre on Sunday, 10 January.',
  '/images/bsa.jpg',
  '{"listedOnArtistsPage": false}'::jsonb,
  true,
  NOW(),
  NOW()
)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  designation = EXCLUDED.designation,
  biography = COALESCE(artists.biography, EXCLUDED.biography),
  profile_image = COALESCE(artists.profile_image, EXCLUDED.profile_image),
  social_links = COALESCE(artists.social_links, '{}'::jsonb) || '{"listedOnArtistsPage": false}'::jsonb,
  is_active = true,
  updated_at = NOW();

INSERT INTO event_artists (id, event_id, artist_id, sort_order, created_at)
SELECT gen_random_uuid(), e.id, a.id, 1, NOW()
FROM events e
CROSS JOIN artists a
WHERE e.slug = 'interactive-discussion-mahabharata'
  AND a.slug = 'dr-bs-ajaikumar'
ON CONFLICT (event_id, artist_id) DO NOTHING;

UPDATE event_artists ea
SET sort_order = CASE a.slug
  WHEN 'amish-tripathi' THEN 0
  WHEN 'dr-bs-ajaikumar' THEN 1
  WHEN 'sumanth' THEN 2
  WHEN 'labonee' THEN 3
  WHEN 'aagnika' THEN 4
  ELSE ea.sort_order
END
FROM events e, artists a
WHERE ea.event_id = e.id
  AND ea.artist_id = a.id
  AND e.slug = 'interactive-discussion-mahabharata';

SELECT a.slug, a.name, ea.sort_order
FROM event_artists ea
JOIN artists a ON a.id = ea.artist_id
JOIN events e ON e.id = ea.event_id
WHERE e.slug = 'interactive-discussion-mahabharata'
ORDER BY ea.sort_order;
