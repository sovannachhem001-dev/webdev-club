BEGIN;

ALTER TABLE public.member_generations
ENABLE ROW LEVEL SECURITY;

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

GRANT DELETE ON public.member_generations TO authenticated;

COMMIT;
