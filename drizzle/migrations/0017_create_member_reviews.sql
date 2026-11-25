CREATE TABLE public.member_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating smallint NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment text NOT NULL CHECK (char_length(btrim(comment)) BETWEEN 10 AND 400),
  is_approved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.member_reviews TO authenticated;
GRANT ALL ON public.member_reviews TO service_role;

ALTER TABLE public.member_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view own review"
ON public.member_reviews
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Admins can view all reviews"
ON public.member_reviews
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Active members can insert own unapproved review"
ON public.member_reviews
FOR INSERT
TO authenticated
WITH CHECK (
  user_id = auth.uid()
  AND is_approved = false
  AND NOT EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.banned = true
  )
);

CREATE POLICY "Active members can update own review as pending"
ON public.member_reviews
FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (
  user_id = auth.uid()
  AND is_approved = false
  AND NOT EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.banned = true
  )
);

CREATE POLICY "Members can delete own review"
ON public.member_reviews
FOR DELETE
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Admins can moderate reviews"
ON public.member_reviews
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete reviews"
ON public.member_reviews
FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.public_member_reviews(_limit int DEFAULT 6)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH approved AS (
    SELECT
      r.id,
      CASE
        WHEN NULLIF(btrim(p.username), '') IS NOT NULL AND position('@' in p.username) = 0 THEN btrim(p.username)
        WHEN NULLIF(btrim(p.display_name), '') IS NOT NULL AND position('@' in p.display_name) = 0 THEN btrim(p.display_name)
        ELSE 'Membre LookupDB'
      END AS author,
      r.rating,
      r.comment,
      (p.plan <> 'decouverte') AS verified_buyer,
      r.created_at,
      r.updated_at
    FROM public.member_reviews r
    JOIN public.profiles p ON p.id = r.user_id
    WHERE r.is_approved = true AND p.banned = false
  )
  SELECT jsonb_build_object(
    'count', (SELECT count(*)::int FROM approved),
    'average', COALESCE((SELECT round(avg(rating)::numeric, 1)::float8 FROM approved), 0),
    'items', COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', a.id,
            'author', a.author,
            'rating', a.rating,
            'comment', a.comment,
            'verified_buyer', a.verified_buyer,
            'created_at', a.created_at
          )
          ORDER BY a.updated_at DESC
        )
        FROM (
          SELECT * FROM approved ORDER BY updated_at DESC LIMIT LEAST(GREATEST(COALESCE(_limit, 6), 1), 24)
        ) a
      ),
      '[]'::jsonb
    )
  );
$$;

GRANT EXECUTE ON FUNCTION public.public_member_reviews(int) TO anon, authenticated, service_role;