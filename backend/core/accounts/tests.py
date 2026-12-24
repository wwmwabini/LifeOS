"""Tests for core.accounts authentication endpoints."""

from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from core.accounts.models import User


class AuthenticationAPITests(APITestCase):
    """Verify registration, login, refresh, profile, and logout flows."""

    def setUp(self) -> None:
        self.password = 'StrongPass!2026'
        self.register_url = reverse('accounts:register')
        self.login_url = reverse('accounts:login')
        self.refresh_url = reverse('accounts:token-refresh')
        self.logout_url = reverse('accounts:logout')
        self.me_url = reverse('accounts:me')

    def test_register_and_fetch_profile(self) -> None:
        response = self.client.post(
            self.register_url,
            {
                'email': 'Reader@Example.com',
                'name': 'Jane Reader',
                'password': self.password,
                'password_confirm': self.password,
            },
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['user']['email'], 'reader@example.com')
        access = response.data['tokens']['access']

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access}')
        me_response = self.client.get(self.me_url)
        self.assertEqual(me_response.status_code, status.HTTP_200_OK)
        self.assertEqual(me_response.data['name'], 'Jane Reader')

    def test_register_rejects_duplicate_email(self) -> None:
        User.objects.create_user(
            email='dup@example.com',
            password=self.password,
            name='Existing',
        )
        response = self.client.post(
            self.register_url,
            {
                'email': 'dup@example.com',
                'name': 'Duplicate',
                'password': self.password,
            },
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('email', response.data)

    def test_login_and_logout_blacklist(self) -> None:
        User.objects.create_user(
            email='member@example.com',
            password=self.password,
            name='Member',
        )
        login_res = self.client.post(
            self.login_url,
            {'email': 'member@example.com', 'password': self.password},
            format='json',
        )
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)
        access = login_res.data['tokens']['access']
        refresh = login_res.data['tokens']['refresh']

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access}')
        logout_res = self.client.post(
            self.logout_url,
            {'refresh': refresh},
            format='json',
        )
        self.assertEqual(logout_res.status_code, status.HTTP_204_NO_CONTENT)

        refresh_res = self.client.post(
            self.refresh_url,
            {'refresh': refresh},
            format='json',
        )
        self.assertEqual(refresh_res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_update_profile_name(self) -> None:
        user = User.objects.create_user(
            email='edit@example.com',
            password=self.password,
            name='Old Name',
        )
        self.client.force_authenticate(user=user)
        res = self.client.patch(
            self.me_url,
            {'name': 'New Name'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['name'], 'New Name')
