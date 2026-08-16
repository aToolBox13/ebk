CREATE POLICY "Anyone signed in can read league banners"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'league-banners');

CREATE POLICY "Authenticated can upload league banners"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'league-banners');

CREATE POLICY "Authenticated can update their league banners"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'league-banners');