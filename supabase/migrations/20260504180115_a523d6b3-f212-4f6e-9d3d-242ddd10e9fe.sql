-- Make hostel-photos bucket public so anonymous browsers can view listing photos.
-- Object access is naturally tied to whether photo paths are exposed; only approved
-- hostels expose paths via the public hostels_public table.
UPDATE storage.buckets SET public = true WHERE id = 'hostel-photos';