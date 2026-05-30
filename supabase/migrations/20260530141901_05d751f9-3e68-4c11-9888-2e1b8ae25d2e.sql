
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS id_document_url text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS id_verified boolean NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS id_skip_reason text;

CREATE TABLE IF NOT EXISTS public.admin_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  message text NOT NULL,
  type text NOT NULL DEFAULT 'info' CHECK (type IN ('info','warning','danger')),
  link text,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_notifications TO authenticated;
GRANT ALL ON public.admin_notifications TO service_role;

ALTER TABLE public.admin_notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users create admin notifications"
ON public.admin_notifications FOR INSERT TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Admins view admin notifications"
ON public.admin_notifications FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins update admin notifications"
ON public.admin_notifications FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins delete admin notifications"
ON public.admin_notifications FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Private storage bucket for landlord ID documents
INSERT INTO storage.buckets (id, name, public)
VALUES ('landlord-ids', 'landlord-ids', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Landlord uploads own id"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'landlord-ids' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Landlord views own id"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'landlord-ids' AND (auth.uid()::text = (storage.foldername(name))[1] OR public.has_role(auth.uid(), 'admin'::app_role)));

CREATE POLICY "Admins manage landlord ids"
ON storage.objects FOR ALL TO authenticated
USING (bucket_id = 'landlord-ids' AND public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (bucket_id = 'landlord-ids' AND public.has_role(auth.uid(), 'admin'::app_role));
