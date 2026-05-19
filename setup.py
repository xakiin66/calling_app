from setuptools import setup, find_packages

with open("requirements.txt") as f:
	install_requires = f.read().strip().split("\n")

# get version from __version__ variable in calling_app/__init__.py
from calling_app import __version__ as version

setup(
	name="calling_app",
	version=version,
	description="Calling App",
	author="af",
	author_email="af",
	packages=find_packages(),
	zip_safe=False,
	include_package_data=True,
	install_requires=install_requires
)
