CREATE POLICY "Anyone can read app files" ON storage.objects FOR SELECT TO anon, authenticated
USING (bucket_id IN ('app-files','app-icons'));