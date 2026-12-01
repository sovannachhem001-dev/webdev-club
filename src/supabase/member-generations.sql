BEGIN;

CREATE TABLE IF NOT EXISTS public.member_generations (
  generation SMALLINT PRIMARY KEY
    CHECK (generation BETWEEN 2000 AND 9999),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.members
ADD COLUMN IF NOT EXISTS generation SMALLINT;

UPDATE public.members
SET generation = CASE
  WHEN EXTRACT(YEAR FROM created_at) = 2027 THEN 2027
  ELSE 2026
END
WHERE generation IS NULL;

ALTER TABLE public.members
ALTER COLUMN generation SET DEFAULT 2027;

ALTER TABLE public.members
ALTER COLUMN generation SET NOT NULL;

ALTER TABLE public.members
DROP CONSTRAINT IF EXISTS members_generation_check;

ALTER TABLE public.members
ADD CONSTRAINT members_generation_check
CHECK (generation BETWEEN 2000 AND 9999);

INSERT INTO public.member_generations (generation)
VALUES (2026), (2027)
ON CONFLICT (generation) DO NOTHING;

INSERT INTO public.member_generations (generation)
SELECT DISTINCT generation
FROM public.members
WHERE generation IS NOT NULL
ON CONFLICT (generation) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.member_generation_settings (
  id SMALLINT PRIMARY KEY CHECK (id = 1),
  default_generation SMALLINT NOT NULL
    REFERENCES public.member_generations(generation)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
);

INSERT INTO public.member_generation_settings (id, default_generation)
VALUES (1, 2027)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.member_generations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_generation_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view member generations"
ON public.member_generations;
CREATE POLICY "Anyone can view member generations"
ON public.member_generations
FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Admins can add member generations"
ON public.member_generations;
CREATE POLICY "Admins can add member generations"
ON public.member_generations
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE admin_users.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Anyone can view member generation settings"
ON public.member_generation_settings;
CREATE POLICY "Anyone can view member generation settings"
ON public.member_generation_settings
FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Admins can update member generation settings"
ON public.member_generation_settings;
CREATE POLICY "Admins can update member generation settings"
ON public.member_generation_settings
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE admin_users.user_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE admin_users.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Admins can delete empty custom generations"
ON public.member_generations;
CREATE POLICY "Admins can delete empty custom generations"
ON public.member_generations
FOR DELETE
TO authenticated
USING (
  NOT EXISTS (
    SELECT 1
    FROM public.member_generation_settings
    WHERE id = 1
      AND default_generation = member_generations.generation
  )
  AND NOT EXISTS (
    SELECT 1
    FROM public.members
    WHERE members.generation = member_generations.generation
  )
  AND EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE admin_users.user_id = auth.uid()
  )
);

CREATE OR REPLACE FUNCTION public.rename_member_generation(
  old_generation SMALLINT,
  new_generation SMALLINT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Only club admins can rename generations'
      USING ERRCODE = '42501';
  END IF;

  IF new_generation IS NULL OR new_generation NOT BETWEEN 2000 AND 9999 THEN
    RAISE EXCEPTION 'Generation year must be between 2000 and 9999';
  END IF;

  IF old_generation = new_generation THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.member_generations
    WHERE generation = old_generation
  ) THEN
    RAISE EXCEPTION 'Generation % does not exist', old_generation;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.member_generations
    WHERE generation = new_generation
  ) THEN
    RAISE EXCEPTION 'Generation % already exists', new_generation
      USING ERRCODE = '23505';
  END IF;

  UPDATE public.members
  SET generation = new_generation
  WHERE generation = old_generation;

  UPDATE public.member_generations
  SET generation = new_generation
  WHERE generation = old_generation;
END;
$$;

REVOKE ALL ON FUNCTION public.rename_member_generation(SMALLINT, SMALLINT)
FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rename_member_generation(SMALLINT, SMALLINT)
TO authenticated;

GRANT SELECT ON public.member_generations TO anon, authenticated;
GRANT INSERT ON public.member_generations TO authenticated;
GRANT DELETE ON public.member_generations TO authenticated;
GRANT SELECT ON public.member_generation_settings TO anon, authenticated;
GRANT UPDATE ON public.member_generation_settings TO authenticated;

COMMIT;
