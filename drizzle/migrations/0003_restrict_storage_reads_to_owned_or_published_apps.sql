ALTER POLICY "Anyone can read app files" ON storage.objects
USING (
  bucket_id IN ('app-files', 'app-icons')
  AND (
    (storage.foldername(name))[1] = (SELECT auth.uid())::text
    OR EXISTS (
      SELECT 1 FROM public.apps AS app
      WHERE app.owner_id::text = (storage.foldername(storage.objects.name))[1]
        AND (
          (storage.objects.bucket_id = 'app-files' AND app.file_path = storage.objects.name)
          OR (storage.objects.bucket_id = 'app-icons' AND app.icon_path = storage.objects.name)
        )
    )
  )
);
COMMENT ON POLICY "Anyone can read app files" ON storage.objects IS 'Only the uploader can read unpublished files. Public reads are limited to exact file or icon paths referenced by a published app belonging to the same uploader.';