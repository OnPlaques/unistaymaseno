DROP POLICY IF EXISTS "Landlord updates own hostels" ON public.hostels;

CREATE POLICY "Admins update any hostel"
ON public.hostels
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Landlord updates own hostel basics"
ON public.hostels
FOR UPDATE
TO authenticated
USING (auth.uid() = landlord_id)
WITH CHECK (auth.uid() = landlord_id);