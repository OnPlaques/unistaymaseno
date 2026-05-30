
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS id_upload_method text CHECK (id_upload_method IN ('camera','gallery'));
